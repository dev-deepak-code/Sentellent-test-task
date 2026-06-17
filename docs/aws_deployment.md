# ☁️ AWS Infrastructure Deployment & CI/CD Pipeline Guide

This guide details how to deploy the Sentellent platform to Amazon Web Services (AWS) using **Terraform** (Infrastructure as Code) and automate updates using **GitHub Actions**.

---

## 🏛️ Part 1: Architecture Diagram

The target production architecture deployed in AWS is structured as follows:

```
                  +--------------------------------+
                  |    Route 53 Domain Routing     |
                  +----------------|---------------+
                                   |
                                   v
                  +--------------------------------+
                  |  CloudFront CDN Distribution  |
                  +----------------|---------------+
                                   |
                +------------------+------------------+
                | (Static Assets)                     | (API Requests)
                v                                     v
     +--------------------+                +----------------------+
     | S3 Frontend Bucket |                |  Application Load    |
     +--------------------+                |    Balancer (ALB)    |
                                           +----------|-----------+
                                                      |
                                                      v
                                           +----------------------+
                                           |  ECS Fargate Cluster |
                                           |  (Backend Service)   |
                                           +----------|-----------+
                                                      |
                                                      v
                                           +----------------------+
                                           |   Amazon RDS Aurora  |
                                           |      (PostgreSQL)    |
                                           +----------------------+
```

---

## 🛠️ Part 2: Infrastructure Provisioning (Terraform)

All infrastructure is defined in the `terraform/` directory.

### 1. Pre-requisites
*   Install the [Terraform CLI](https://developer.hashicorp.com/terraform/downloads).
*   Configure your AWS developer credentials locally (`aws configure`).

### 2. Configure Variables
Create a local variable override file `terraform/terraform.tfvars` (ensure it remains git-ignored):
```hcl
aws_region        = "us-east-1"
db_password       = "ChooseAStrongPassword123!"
openai_api_key    = "sk-proj-..."
composio_api_key  = "ak_..."
auth_secret       = "your-32-byte-base64-secret"
```

### 3. Deploy the Infrastructure
Run the following commands in the `terraform/` directory:
```bash
# Initialize Terraform provider plugins
terraform init

# Create an execution plan and verify changes
terraform plan -out=tfplan.binary

# Apply the configurations to provision the AWS cloud resources
terraform apply tfplan.binary
```

---

## 🚀 Part 3: GitHub Actions CI/CD Pipeline

The CI/CD pipeline defined in `.github/workflows/deploy.yml` triggers automatically on every push to the `main` branch.

### 1. Workflow Phases
1.  **Alembic Migrations**: Installs Python and backend dependencies, then runs `alembic upgrade head` directly against the provisioned RDS database to apply migrations.
2.  **Deploy Backend Container**:
    *   Builds the backend Docker image using `backend/Dockerfile`.
    *   Logs in and pushes the container to **Amazon Elastic Container Registry (ECR)**.
    *   Updates the ECS task definition and triggers a rolling deployment in **Amazon ECS (Fargate)**.
3.  **Deploy Frontend Site**:
    *   Compiles static production React assets using Vite (`npm run build`).
    *   Synchronizes compiled files to the **Amazon S3** static website hosting bucket.
    *   Invalidates the **Amazon CloudFront** CDN cache to ensure instant client updates.

### 2. Configure GitHub Secrets
To authorize the deployment runner, add the following secrets in your GitHub repository's **Settings** > **Secrets and variables** > **Actions**:

| Secret Key | Description |
| :--- | :--- |
| `AWS_ACCESS_KEY_ID` | AWS IAM deployment user key |
| `AWS_SECRET_ACCESS_KEY` | AWS IAM deployment secret key |
| `AWS_REGION` | Target deployment region (e.g., `us-east-1`) |
| `DB_HOST` | RDS Database cluster endpoint hostname |
| `DB_USER` | Database Master username |
| `DB_PASSWORD` | Database Master password |
| `DB_NAME` | Target database name (`sentellent_db`) |
| `DB_PORT` | RDS Database port (typically `5432`) |
| `ECR_BACKEND_REPO_NAME` | Name of your backend ECR repository |
| `ECS_CLUSTER_NAME` | Target Amazon ECS cluster name |
| `ECS_SERVICE_NAME` | Target Amazon ECS service name |
| `ECS_TASK_FAMILY` | ECS task definition family name |
| `S3_FRONTEND_BUCKET_NAME` | Name of the frontend S3 deployment bucket |
| `CLOUDFRONT_DIST_ID` | CloudFront Distribution ID for asset caching |
