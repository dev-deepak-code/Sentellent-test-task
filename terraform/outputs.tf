output "vpc_id" {
  value       = aws_vpc.main.id
  description = "The ID of the VPC"
}

output "database_endpoint" {
  value       = aws_db_instance.postgres.endpoint
  description = "The database endpoint connection string"
}

output "load_balancer_dns" {
  value       = aws_lb.main.dns_name
  description = "The public DNS name of the application load balancer (Backend API endpoint)"
}

output "cloudfront_domain" {
  value       = aws_cloudfront_distribution.s3_distribution.domain_name
  description = "The domain name of the CloudFront distribution (Frontend Client endpoint)"
}
