# ReSearch-AI --- DevOps Implementation Roadmap

> **Goal:** Turn the existing MERN + Generative AI ReSearch-AI
> application into a production-style deployment with containerization,
> automated CI/CD, cloud hosting, security, monitoring, and
> infrastructure automation.
>
> **Recommended approach:** Implement each phase on the existing
> project. Do not jump directly from Docker Compose to Kubernetes. First
> make the current containers reliable, then automate builds and
> deployments.

------------------------------------------------------------------------

## 1. Current Project Structure

The current repository structure is:

``` text
Research-AI/
├── .doc/
├── backend/
│   └── Dockerfile
├── frontend/
│   ├── Dockerfile
│   └── nginx.conf
└── docker-compose.yml
```

Current setup:

-   Separate Dockerfile for the frontend.
-   Separate Dockerfile for the backend.
-   Nginx configuration in the frontend folder.
-   A root-level `docker-compose.yml` that orchestrates the services.
-   MongoDB may be hosted in Docker, MongoDB Atlas, or locally. Confirm
    the actual setup before changing database configuration.

This is a good starting structure. Keep the existing application and
improve its deployment setup incrementally.

------------------------------------------------------------------------

## 2. Target Production Architecture

The intended deployment flow is:

``` text
Developer
   |
   | Push code
   v
GitHub Repository
   |
   v
GitHub Actions (CI)
   |
   |-- Install dependencies
   |-- Run tests
   |-- Build frontend/backend
   |-- Build Docker images
   v
Container Registry
(GitHub Container Registry or Docker Hub)
   |
   | Pull published images
   v
Cloud VM (AWS EC2 or another VPS)
   |
   v
Docker Compose
   |
   |-- Frontend container
   |-- Backend container
   |-- Other required services
   v
Nginx + HTTPS
   |
   v
Users
```

Supporting capabilities will be added alongside this flow:

-   Secrets and environment configuration.
-   Container and application logging.
-   Monitoring and alerting.
-   Infrastructure as Code.
-   Kubernetes orchestration as a later learning phase.

------------------------------------------------------------------------

## 3. Complete DevOps Learning and Implementation Roadmap

### Phase 1 --- Containerization and Docker Compose

**Status:** In progress. Frontend and backend Dockerfiles, Nginx
configuration, and Docker Compose already exist.

Improve and verify the current setup:

-   [ ] Review the frontend Dockerfile.
-   [ ] Review the backend Dockerfile.
-   [ ] Review the Nginx configuration.
-   [ ] Review the root `docker-compose.yml`.
-   [ ] Add appropriate `.dockerignore` files.
-   [ ] Implement multi-stage Docker builds where useful.
-   [ ] Understand Docker images, containers, layers, and build cache.
-   [ ] Configure Docker Compose service networking.
-   [ ] Configure persistent volumes for stateful services, if
    applicable.
-   [ ] Add container health checks.
-   [ ] Configure restart policies.
-   [ ] Configure environment variables through an environment file or
    deployment environment.
-   [ ] Avoid copying secrets into Docker images.
-   [ ] Consider CPU and memory limits for deployment.
-   [ ] Verify clean startup, shutdown, and rebuild behavior.

**Project-specific considerations:**

-   If MongoDB runs as a container, use a named volume so database data
    survives container recreation.
-   If MongoDB is hosted on Atlas, do not create an unnecessary local
    MongoDB container. Configure the connection securely through
    environment variables.
-   Ensure frontend-to-backend communication uses service names and the
    correct internal ports where appropriate.
-   Do not expose internal service ports publicly unless required.
-   ReSearch-AI uses Server-Sent Events (SSE) for streaming responses.
    Nginx must be configured so that SSE responses are not buffered.
    Verify the SSE endpoint end-to-end after every proxy configuration
    change.
-   Add health checks that verify application readiness, not merely that
    a process exists.

**Phase 1 completion criteria:**

-   [ ] A fresh clone can be built and started using documented
    commands.
-   [ ] All required services communicate successfully.
-   [ ] Persistent data behaves as expected.
-   [ ] Health checks report the correct service state.
-   [ ] SSE streaming works through Nginx.
-   [ ] Secrets are not committed or baked into images.

### Phase 2 --- CI/CD with GitHub Actions

**Next major learning target.**

Learn:

-   [ ] What Continuous Integration (CI) means.
-   [ ] What Continuous Delivery and Continuous Deployment (CD) mean.
-   [ ] GitHub Actions workflows.
-   [ ] Workflow triggers, jobs, steps, and runners.
-   [ ] Workflow environment variables and secrets.
-   [ ] Dependency installation and caching.
-   [ ] Automated tests and build validation.
-   [ ] Docker image build automation.
-   [ ] Image tagging and versioning.
-   [ ] Publishing images to a container registry.
-   [ ] Deployment automation.

**Suggested CI workflow:**

When code is pushed or a pull request is opened:

1.  Check out the repository.
2.  Set up the required runtime versions.
3.  Install frontend and backend dependencies.
4.  Run available automated tests.
5.  Run linting or other quality checks if configured.
6.  Build the frontend and backend.
7.  Build Docker images.
8.  Publish images only after the required checks pass and the workflow
    is authorized to publish.

**Suggested CD workflow:**

After a successful release or an approved push to the deployment branch:

1.  Connect securely to the deployment server or use a deployment
    mechanism with equivalent security.
2.  Pull the newly published image tags.
3.  Apply the production environment configuration.
4.  Deploy using Docker Compose.
5.  Check service health.
6.  Report deployment success or failure.

**Important:** Do not put passwords, API keys, database credentials,
private keys, or tokens directly in workflow files. Store sensitive
values in GitHub Actions secrets or an appropriate secrets manager.

**Phase 2 completion criteria:**

-   [ ] Pull requests trigger automated checks.
-   [ ] Failed tests prevent publishing/deployment.
-   [ ] Successful builds produce versioned images.
-   [ ] Images are pushed to a registry.
-   [ ] Deployment can be triggered through a controlled workflow.
-   [ ] Deployment failure is visible and recoverable.

### Phase 3 --- Linux, Cloud, and Deployment

Learn the server fundamentals before automating production deployment:

-   [ ] Linux filesystem and permissions.
-   [ ] Processes and services.
-   [ ] Package management.
-   [ ] SSH and key-based authentication.
-   [ ] Basic shell scripting.
-   [ ] Server resource inspection.
-   [ ] Firewall fundamentals.
-   [ ] Virtual Private Servers (VPS).
-   [ ] AWS EC2 fundamentals, if AWS is selected.
-   [ ] Security groups and inbound/outbound rules.
-   [ ] Deploy Docker and Docker Compose on the server.
-   [ ] Configure a domain name and DNS records.
-   [ ] Configure HTTPS using SSL/TLS certificates (for example, Let's
    Encrypt).

**Deployment target:** AWS EC2 is the suggested learning target, but
another VPS is also suitable. Choose one platform and complete a working
deployment before exploring multiple providers.

**Phase 3 completion criteria:**

-   [ ] Application is reachable on a public domain or server address.
-   [ ] HTTPS works.
-   [ ] Only required ports are exposed.
-   [ ] Application can be restarted and updated safely.
-   [ ] Deployment instructions are documented.

### Phase 4 --- Reverse Proxy and Security

Learn and implement:

-   [ ] Nginx reverse proxy concepts.
-   [ ] Routing requests to frontend and backend services.
-   [ ] Load-balancing fundamentals.
-   [ ] HTTPS termination and TLS basics.
-   [ ] Secure environment-variable handling.
-   [ ] Secrets management.
-   [ ] Non-root container users where practical.
-   [ ] Minimal base images and image scanning.
-   [ ] Firewall and network security.
-   [ ] Principle of least privilege.
-   [ ] Secure SSH configuration.
-   [ ] Rate limiting and request-size limits where appropriate.

**ReSearch-AI-specific check:** Preserve correct SSE behavior through
the reverse proxy. Verify streaming, timeouts, and connection handling
rather than assuming ordinary HTTP proxy settings are sufficient.

### Phase 5 --- Monitoring, Logging, and Alerting

Learn:

-   [ ] Docker logs and log inspection.
-   [ ] Application logging.
-   [ ] Centralized logging concepts.
-   [ ] Metrics, logs, and traces: how they differ.
-   [ ] Prometheus.
-   [ ] Grafana dashboards.
-   [ ] Alerting rules and notifications.
-   [ ] Basic service availability monitoring.
-   [ ] CPU, memory, disk, and network monitoring.
-   [ ] Application-level error and latency monitoring.

**Suggested initial monitoring goals:**

-   Track whether frontend and backend services are healthy.
-   Track CPU and memory usage on the server.
-   Inspect backend errors and request failures.
-   Monitor API response latency.
-   Verify that SSE requests remain functional.
-   Configure alerts for service downtime and resource exhaustion.

### Phase 6 --- Infrastructure as Code

Learn Terraform after manually understanding the cloud infrastructure:

-   [ ] Infrastructure as Code (IaC) concepts.
-   [ ] Terraform configuration and providers.
-   [ ] Resources and data sources.
-   [ ] Variables and outputs.
-   [ ] State files and remote state concepts.
-   [ ] Reusable modules.
-   [ ] Provision cloud infrastructure using Terraform.
-   [ ] Keep credentials and sensitive state protected.

**Goal:** Recreate the required deployment infrastructure through
version-controlled configuration instead of relying only on manual
cloud-console setup.

### Phase 7 --- Kubernetes and Container Orchestration

Learn Kubernetes after understanding Docker, Compose, deployment,
networking, and server operations.

Topics:

-   [ ] Kubernetes architecture and control plane.
-   [ ] Nodes and Pods.
-   [ ] Deployments and ReplicaSets.
-   [ ] Services and service discovery.
-   [ ] ConfigMaps and Secrets.
-   [ ] Persistent Volumes and Persistent Volume Claims.
-   [ ] Liveness, readiness, and startup probes.
-   [ ] Ingress.
-   [ ] Resource requests and limits.
-   [ ] Horizontal Pod Autoscaling.
-   [ ] Rolling updates and rollbacks.
-   [ ] Helm basics.

**Goal:** Deploy and operate the application using Kubernetes concepts.
Kubernetes is a later orchestration step, not the immediate next task.

------------------------------------------------------------------------

## 4. Recommended Implementation Order

Follow this sequence rather than trying to learn every tool at once:

  ------------------------------------------------------------------------
                         Order Practical task        Expected outcome
  ---------------------------- --------------------- ---------------------
                             1 Improve Dockerfiles   Reliable containers
                               and Compose           

                             2 Add networking,       Correct service
                               volumes, and health   communication and
                               checks                persistence

                             3 Verify Nginx and SSE  Streaming works
                                                     through the proxy

                             4 Create GitHub Actions Automated tests and
                               CI                    builds

                             5 Publish Docker images Versioned images in a
                                                     registry

                             6 Provision a cloud VM  A reachable
                                                     deployment server

                             7 Deploy with Docker    Live application
                               Compose               

                             8 Automate deployment   Repeatable releases
                               (CD)                  

                             9 Add HTTPS and         Safer production
                               security hardening    access

                            10 Add monitoring and    Operational
                               logging               visibility

                            11 Learn Terraform       Reproducible
                                                     infrastructure

                            12 Learn Kubernetes      Container
                                                     orchestration
  ------------------------------------------------------------------------

------------------------------------------------------------------------

## 5. Immediate Next Steps

Do these before starting GitHub Actions:

1.  Review the existing frontend Dockerfile.
2.  Review the existing backend Dockerfile.
3.  Review `frontend/nginx.conf`, especially the SSE proxy route.
4.  Review `docker-compose.yml`.
5.  Add `.dockerignore` files in the relevant build contexts.
6.  Confirm where MongoDB runs: Docker, Atlas, or local machine.
7.  Verify container networking and persistent storage requirements.
8.  Add health checks and suitable restart policies.
9.  Build and run the complete application from a clean state.
10. Test normal API requests and AI response streaming.

Once these checks pass, begin Phase 2 with GitHub Actions.

------------------------------------------------------------------------

## 6. Useful Official Learning Resources

-   [Docker documentation](https://docs.docker.com/)
-   [Docker multi-stage
    builds](https://docs.docker.com/build/building/multi-stage/)
-   [Docker Compose documentation](https://docs.docker.com/compose/)
-   [GitHub Actions documentation](https://docs.github.com/en/actions)
-   [GitHub Container Registry
    documentation](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry)
-   [AWS EC2 documentation](https://docs.aws.amazon.com/ec2/)
-   [Nginx documentation](https://nginx.org/en/docs/)
-   [Prometheus documentation](https://prometheus.io/docs/)
-   [Grafana documentation](https://grafana.com/docs/)
-   [Terraform
    documentation](https://developer.hashicorp.com/terraform/docs)
-   [Kubernetes documentation](https://kubernetes.io/docs/home/)

------------------------------------------------------------------------

## 7. Working Rules for This Project

-   Implement one phase at a time.
-   Prefer understanding and verifying each concept over copying
    configuration.
-   Do not introduce Kubernetes before the Docker Compose deployment is
    reliable.
-   Do not commit `.env` files containing secrets.
-   Use placeholders in example configuration and document required
    variables.
-   Keep development and production configuration separate.
-   Test both normal API requests and SSE streaming after Nginx or
    deployment changes.
-   Document commands, architecture decisions, and troubleshooting steps
    as the project evolves.
-   Do not claim a DevOps tool is implemented until it has been
    configured and tested in this repository.

**Final outcome:** A ReSearch-AI deployment workflow where code changes
are automatically validated, Docker images are built and published, the
application is deployed to a cloud server, and the running system can be
monitored and maintained.
