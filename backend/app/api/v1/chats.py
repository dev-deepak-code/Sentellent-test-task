import uuid
from typing import List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlmodel import Session, select
from pydantic import BaseModel
from app.core.db import get_session
from app.api.deps import get_current_user
from app.models.models import User, ChatSession, ChatMessage
from app.services.agent_service import AgentService
from app.core.logging_config import logger

router = APIRouter(prefix="/chats", tags=["Chat Management"])

class ChatSessionCreate(BaseModel):
    title: str = "New Chat Workspace"

class ChatMessageCreate(BaseModel):
    content: str

@router.get("/sessions", response_model=List[Dict[str, Any]])
def list_sessions(
    db: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    List all chat sessions belonging to the authenticated user.
    """
    statement = select(ChatSession).where(ChatSession.user_id == current_user.id).order_by(ChatSession.created_at.desc())
    sessions = db.exec(statement).all()
    
    result = []
    for s in sessions:
        result.append({
            "id": str(s.id),
            "title": s.title,
            "created_at": s.created_at.isoformat()
        })
    return result

@router.post("/sessions", response_model=Dict[str, Any])
def create_session(
    payload: ChatSessionCreate,
    db: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Create a new chat session for the authenticated user.
    """
    new_session = ChatSession(
        title=payload.title,
        user_id=current_user.id
    )
    db.add(new_session)
    db.commit()
    db.refresh(new_session)
    
    return {
        "id": str(new_session.id),
        "title": new_session.title,
        "created_at": new_session.created_at.isoformat()
    }

@router.delete("/sessions/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_session(
    session_id: uuid.UUID,
    db: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Delete a specific chat session belonging to the authenticated user.
    """
    session = db.exec(
        select(ChatSession).where(ChatSession.id == session_id, ChatSession.user_id == current_user.id)
    ).first()
    
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Chat session not found."
        )
        
    db.delete(session)
    db.commit()
    return None

@router.get("/sessions/{session_id}/messages", response_model=List[Dict[str, Any]])
def get_session_messages(
    session_id: uuid.UUID,
    db: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Get all messages inside a specific session.
    """
    # Verify session belongs to user
    session = db.exec(
        select(ChatSession).where(ChatSession.id == session_id, ChatSession.user_id == current_user.id)
    ).first()
    
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Chat session not found."
        )
        
    statement = select(ChatMessage).where(ChatMessage.session_id == session_id).order_by(ChatMessage.created_at.asc())
    messages = db.exec(statement).all()
    
    result = []
    for m in messages:
        result.append({
            "id": str(m.id),
            "role": m.role,
            "content": m.content,
            "created_at": m.created_at.isoformat()
        })
    return result

@router.post("/sessions/{session_id}/messages", response_model=Dict[str, Any])
async def post_message(
    session_id: uuid.UUID,
    payload: ChatMessageCreate,
    request: Request,
    db: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Post a new user message to a chat session, and generate the assistant response.
    """
    # Verify session belongs to user
    session = db.exec(
        select(ChatSession).where(ChatSession.id == session_id, ChatSession.user_id == current_user.id)
    ).first()
    
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Chat session not found."
        )
        
    # 1. Save user message
    user_msg = ChatMessage(
        session_id=session_id,
        role="user",
        content=payload.content
    )
    db.add(user_msg)
    
    # Update session title dynamically if it was still "New Chat Workspace"
    if session.title == "New Chat Workspace":
        words = payload.content.split()
        short_title = " ".join(words[:5])
        if len(words) > 5:
            short_title += "..."
        session.title = short_title
        db.add(session)

    # 2. Generate Agent Response using LangGraph StateGraph (which has built-in saver and store)
    reply = await AgentService.run_agent_graph(
        user=current_user,
        session_id=session_id,
        user_message=payload.content,
        store=request.app.state.store,
        checkpointer=request.app.state.checkpointer
    )

    assistant_msg = ChatMessage(
        session_id=session_id,
        role="assistant",
        content=reply
    )
    db.add(assistant_msg)
    
    db.commit()
    db.refresh(user_msg)
    db.refresh(assistant_msg)
    
    return {
        "user_message": {
            "id": str(user_msg.id),
            "role": user_msg.role,
            "content": user_msg.content,
            "created_at": user_msg.created_at.isoformat()
        },
        "assistant_message": {
            "id": str(assistant_msg.id),
            "role": assistant_msg.role,
            "content": assistant_msg.content,
            "created_at": assistant_msg.created_at.isoformat()
        },
        "session_title": session.title
    }
