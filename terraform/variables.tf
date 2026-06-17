variable "aws_region" {
  type        = string
  description = "AWS deployment region"
  default     = "us-east-1"
}

variable "project_name" {
  type        = string
  description = "Project name prefix for resources"
  default     = "sentellent"
}

variable "environment" {
  type        = string
  description = "Application deployment environment"
  default     = "production"
}

variable "vpc_cidr" {
  type        = string
  description = "VPC CIDR block"
  default     = "10.0.0.0/16"
}

variable "db_name" {
  type        = string
  description = "PostgreSQL database name"
  default     = "sentellent_db"
}

variable "db_user" {
  type        = string
  description = "PostgreSQL master user"
  default     = "postgres"
}

variable "db_password" {
  type        = string
  description = "PostgreSQL master password"
  sensitive   = true
}

variable "openai_api_key" {
  type        = string
  description = "OpenAI API Key"
  sensitive   = true
}

variable "composio_api_key" {
  type        = string
  description = "Composio API Key"
  sensitive   = true
}

variable "auth_secret" {
  type        = string
  description = "Secret key for JWT generation/signing"
  sensitive   = true
}

variable "auth_google_id" {
  type        = string
  description = "Google OAuth Client ID"
}

variable "auth_google_secret" {
  type        = string
  description = "Google OAuth Client Secret"
  sensitive   = true
}
