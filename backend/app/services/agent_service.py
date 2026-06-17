import os
import uuid
from typing import Optional, Dict, Any, List
from pydantic import BaseModel, Field
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage
from langchain_core.output_parsers import PydanticOutputParser
from langchain_openai import ChatOpenAI
from langchain_core.tools import tool
from langchain_core.runnables import RunnableConfig
from langgraph.graph import StateGraph, MessagesState, START, END
from langgraph.store.base import BaseStore
from composio import Composio
from composio_langchain import LangchainProvider
from app.core.config import settings
from app.core.logging_config import logger
from app.models.models import User

# 1. Define the Pydantic output model for ReAct step
class ReActStep(BaseModel):
    thought: str = Field(description="Your reasoning about the current state, what tools to call next or if we should finish.")
    action: Optional[str] = Field(None, description="The name of the tool to invoke. Must match one of the available tools exactly. Omit if you have the final answer.")
    action_input: Optional[Dict[str, Any]] = Field(None, description="The key-value arguments to pass to the tool. Omit if no action.")
    final_answer: Optional[str] = Field(None, description="The final response to the user. Omit if you are calling a tool.")

# Initialize the Pydantic output parser
parser = PydanticOutputParser(pydantic_object=ReActStep)

def make_save_preference_tool(store: BaseStore, user_id: int):
    """
    Dynamically constructs the save_user_preference_tool bound to the correct store and user_id.
    """
    @tool
    async def save_user_preference_tool(preference: str) -> str:
        """
        Save a new preference or fact about the user for future sessions.
        Args:
            preference: The preference or fact to remember (e.g. 'User prefers brief emails', 'User's work hours are 9-5').
        """
        namespace = ("memories", str(user_id))
        import uuid
        memory_id = str(uuid.uuid4())
        await store.aput(namespace, memory_id, {"data": preference})
        logger.info(f"save_user_preference_tool: Saved preference for user {user_id}: '{preference}'")
        return f"Successfully saved preference: {preference}"
    return save_user_preference_tool

class AgentState(MessagesState):
    next_step: Optional[Dict[str, Any]] = None

class AgentService:
    @staticmethod
    def get_prompt_template() -> str:
        """
        Loads the ReAct prompt template from the separate prompts directory.
        """
        prompt_path = os.path.join(
            os.path.dirname(os.path.dirname(__file__)), 
            "prompts", 
            "react_prompt.txt"
        )
        if os.path.exists(prompt_path):
            with open(prompt_path, "r", encoding="utf-8") as f:
                return f.read()
        else:
            logger.error(f"AgentService: Prompt file not found at {prompt_path}")
            raise FileNotFoundError("Prompt template file missing.")

    @classmethod
    async def run_agent_graph(
        cls,
        user: User,
        session_id: uuid.UUID,
        user_message: str,
        store: BaseStore,
        checkpointer: Any
    ) -> str:
        """
        Runs the agent using a LangGraph StateGraph, compiling with PostgresStore and PostgresSaver.
        Supports automatic user preference migration, conversational Q&A, and tool usage.
        """
        logger.info(f"AgentService: Initializing agent graph run for user={user.email}, session_id={session_id}")

        # Define internal helper to load tools
        def get_user_tools(config: RunnableConfig) -> List[Any]:
            toolkits = []
            if user.gmail_enabled:
                toolkits.append("GMAIL")
            if user.calendar_enabled:
                toolkits.append("googlecalendar")

            tools = []
            if toolkits:
                try:
                    if settings.COMPOSIO_API_KEY:
                        os.environ["COMPOSIO_API_KEY"] = settings.COMPOSIO_API_KEY

                    composio = Composio(provider=LangchainProvider())
                    tools = composio.tools.get(
                        user_id=user.email,
                        toolkits=toolkits,
                        limit=150
                    )
                except Exception as e:
                    logger.error(f"AgentService: Failed to load Composio tools: {e}")
            
            # Append memory tool
            save_tool = make_save_preference_tool(store, user.id)
            tools.append(save_tool)
            return tools

        # Node 1: Agent logic
        async def agent_node(state: AgentState, config: RunnableConfig):
            logger.info("AgentService: Running agent node...")
            namespace = ("memories", str(user.id))
            
            # Fetch user memories
            memories = await store.asearch(namespace)
            
            # Dynamic migration of old database long_term_memory
            if not memories and user.long_term_memory:
                logger.info(f"AgentService: Migrating legacy DB memory for user {user.id} to store.")
                await store.aput(namespace, "migrated_profile", {"data": user.long_term_memory})
                memories = await store.asearch(namespace)

            memory_list = []
            for m in memories:
                if "data" in m.value:
                    memory_list.append(m.value["data"])
            user_memory = "\n".join(memory_list) if memory_list else "No saved user preferences."

            # Fetch tools
            tools = get_user_tools(config)
            tool_descriptions = "\n".join([f"- {t.name}: {t.description}" for t in tools])

            # Prepare prompts
            format_instructions = parser.get_format_instructions()
            prompt_template = cls.get_prompt_template()

            # Determine latest user input content (ignore observations)
            user_input = user_message
            for msg in reversed(state["messages"]):
                if isinstance(msg, HumanMessage) and not msg.content.startswith("Observation:"):
                    user_input = msg.content
                    break

            import datetime
            current_time_str = datetime.datetime.now().strftime("%A, %B %d, %Y, %I:%M %p")

            system_prompt = prompt_template.format(
                user_input=user_input,
                format_instructions=format_instructions,
                tool_descriptions=tool_descriptions if tool_descriptions else "No tools available.",
                user_memory=user_memory,
                chat_history="",  # Chat history is handled natively by LangGraph checkpointer
                current_time=current_time_str
            )

            # Initialize model
            llm_model = settings.LLM_MODEL or "gpt-4.1-nano"
            if settings.OPENAI_API_KEY:
                os.environ["OPENAI_API_KEY"] = settings.OPENAI_API_KEY

            llm = ChatOpenAI(
                model=llm_model,
                openai_api_key=settings.OPENAI_API_KEY,
                temperature=0,
                model_kwargs={"response_format": {"type": "json_object"}}
            )

            # Prepend SystemMessage to state messages
            messages = [SystemMessage(content=system_prompt)] + state["messages"]

            try:
                response = await llm.ainvoke(messages)
                raw_content = response.content.strip()
                logger.info(f"AgentService: Raw LLM output: {raw_content}")

                # Clean markdown JSON wraps
                cleaned = raw_content
                if cleaned.startswith("```json"):
                    cleaned = cleaned[7:]
                if cleaned.endswith("```"):
                    cleaned = cleaned[:-3]
                cleaned = cleaned.strip()

                try:
                    step: ReActStep = parser.parse(cleaned)
                except Exception as parse_err:
                    logger.warning(f"AgentService: PydanticOutputParser failed, trying manual JSON parse: {parse_err}")
                    import json
                    data = json.loads(cleaned)
                    step = ReActStep(
                        thought=data.get("thought", "Reasoning..."),
                        action=data.get("action"),
                        action_input=data.get("action_input"),
                        final_answer=data.get("final_answer")
                    )
            except Exception as e:
                logger.error(f"AgentService: LLM invocation or parsing failed: {e}")
                step = ReActStep(
                    thought="Encountered an understanding error.",
                    final_answer="I had trouble processing the request. Could you please try again?"
                )
                raw_content = '{"thought": "Error", "final_answer": "I had trouble processing the request. Could you please try again?"}'

            return {
                "messages": [AIMessage(content=raw_content)],
                "next_step": step.model_dump()
            }

        # Node 2: Tools execution
        async def tools_node(state: AgentState, config: RunnableConfig):
            logger.info("AgentService: Running tools node...")
            next_step = state.get("next_step")
            if not next_step or not next_step.get("action"):
                return {"messages": []}

            tool_name = next_step.get("action")
            tool_args = next_step.get("action_input") or {}
            logger.info(f"AgentService: Executing tool '{tool_name}' with args={tool_args}")

            tools = get_user_tools(config)
            tool_instance = next((t for t in tools if t.name == tool_name), None)

            if not tool_instance:
                observation = f"Error: Tool '{tool_name}' is not available."
            else:
                try:
                    if "user_id" in tool_args and tool_args["user_id"] == "me":
                        tool_args["user_id"] = user.email
                    
                    tool_result = await tool_instance.ainvoke(tool_args)
                    observation = str(tool_result)
                except Exception as e:
                    observation = f"Error executing tool '{tool_name}': {str(e)}"
                    logger.error(f"AgentService: Tool error: {observation}")

            return {
                "messages": [HumanMessage(content=f"Observation: {observation}")],
                "next_step": None
            }

        # Conditional routing edge
        def should_continue(state: AgentState) -> str:
            next_step = state.get("next_step")
            if next_step:
                action = next_step.get("action")
                if action and isinstance(action, str):
                    act_clean = action.strip().lower()
                    if act_clean and act_clean not in ("final_answer", "null", "none"):
                        return "tools"
            return END

        # Define graph workflow
        builder = StateGraph(AgentState)
        builder.add_node("agent", agent_node)
        builder.add_node("tools", tools_node)
        builder.add_edge(START, "agent")
        builder.add_conditional_edges(
            "agent",
            should_continue,
            {
                "tools": "tools",
                END: END
            }
        )
        builder.add_edge("tools", "agent")

        # Compile graph with saver checkpointer and store
        graph = builder.compile(checkpointer=checkpointer, store=store)

        # Invoke graph asynchronously
        config = {
            "configurable": {
                "thread_id": str(session_id),
                "user_id": str(user.id)
            },
            "recursion_limit": 25
        }

        try:
            result = await graph.ainvoke(
                {"messages": [HumanMessage(content=user_message)]},
                config
            )

            # Extract final answer
            final_answer = None
            if "next_step" in result and result["next_step"]:
                final_answer = result["next_step"].get("final_answer")

            if not final_answer:
                last_msg = result["messages"][-1]
                cleaned = last_msg.content.strip()
                if cleaned.startswith("```json"):
                    cleaned = cleaned[7:]
                if cleaned.endswith("```"):
                    cleaned = cleaned[:-3]
                cleaned = cleaned.strip()
                try:
                    parsed = parser.parse(cleaned)
                    final_answer = parsed.final_answer or parsed.thought
                except Exception:
                    final_answer = last_msg.content

            logger.info(f"AgentService: Graph run completed successfully. Final Answer: '{final_answer[:100]}...'")
            return final_answer
        except Exception as e:
            logger.error(f"AgentService: Error executing agent graph: {e}")
            return "An error occurred while running the agent graph workspace."
