from decimal import Decimal
from django.core.cache import cache
from django.test import TestCase
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status

from accounts.models import JobSeekerProfile, Skill
from applications.models import Application
from companies.models import Company, EmployerProfile
from jobs.models import Job, JobCategory, SavedJob

User = get_user_model()


class JobOrderingSecurityTests(TestCase):
    """Verify strict ordering whitelist and protection against FieldError 500s / internal field probing."""

    def setUp(self):
        self.client = APIClient()
        self.emp_user = User.objects.create_user(
            username="job_order_emp",
            email="job_order_emp@example.com",
            password="StrongPassword123!",
            user_type="employer",
        )
        self.company = Company.objects.create(name="Order Corp", slug="order-corp", created_by=self.emp_user)
        self.emp_profile = EmployerProfile.objects.create(user=self.emp_user, company=self.company, is_company_admin=True)
        self.category = JobCategory.objects.create(name="Software", slug="software")

        self.job_alpha = Job.objects.create(
            title="Alpha Engineer",
            slug="alpha-engineer",
            company=self.company,
            posted_by=self.emp_profile,
            category=self.category,
            description="Alpha role",
            responsibilities="Build alpha",
            job_type="full-time",
            salary_min=Decimal("100000.00"),
            views_count=10,
            status="published",
        )
        self.job_zeta = Job.objects.create(
            title="Zeta Engineer",
            slug="zeta-engineer",
            company=self.company,
            posted_by=self.emp_profile,
            category=self.category,
            description="Zeta role",
            responsibilities="Build zeta",
            job_type="full-time",
            salary_min=Decimal("300000.00"),
            views_count=50,
            status="published",
        )
        self.job_beta = Job.objects.create(
            title="Beta Engineer",
            slug="beta-engineer",
            company=self.company,
            posted_by=self.emp_profile,
            category=self.category,
            description="Beta role",
            responsibilities="Build beta",
            job_type="full-time",
            salary_min=Decimal("200000.00"),
            views_count=30,
            status="published",
        )

    def test_valid_ordering_by_salary_min(self):
        """Whitelisted salary_min ascending and descending ordering works."""
        res_asc = self.client.get("/api/jobs/?ordering=salary_min")
        self.assertEqual(res_asc.status_code, status.HTTP_200_OK)
        titles_asc = [j["title"] for j in res_asc.data["results"]]
        self.assertEqual(titles_asc, ["Alpha Engineer", "Beta Engineer", "Zeta Engineer"])

        res_desc = self.client.get("/api/jobs/?ordering=-salary_min")
        self.assertEqual(res_desc.status_code, status.HTTP_200_OK)
        titles_desc = [j["title"] for j in res_desc.data["results"]]
        self.assertEqual(titles_desc, ["Zeta Engineer", "Beta Engineer", "Alpha Engineer"])

    def test_valid_ordering_by_title_and_views_count(self):
        """Whitelisted title and views_count ordering works as expected."""
        res_title = self.client.get("/api/jobs/?ordering=title")
        self.assertEqual(res_title.status_code, status.HTTP_200_OK)
        self.assertEqual([j["title"] for j in res_title.data["results"]], ["Alpha Engineer", "Beta Engineer", "Zeta Engineer"])

        res_views = self.client.get("/api/jobs/?ordering=-views_count")
        self.assertEqual(res_views.status_code, status.HTTP_200_OK)
        self.assertEqual([j["title"] for j in res_views.data["results"]], ["Zeta Engineer", "Beta Engineer", "Alpha Engineer"])

    def test_invalid_ordering_param_falls_back_safely_without_500(self):
        """Passing ?ordering=foo does NOT raise FieldError 500 and falls back to default ordering."""
        default_res = self.client.get("/api/jobs/")
        invalid_res = self.client.get("/api/jobs/?ordering=foo")
        self.assertEqual(invalid_res.status_code, status.HTTP_200_OK)
        self.assertEqual([j["id"] for j in invalid_res.data["results"]], [j["id"] for j in default_res.data["results"]])

    def test_internal_related_field_ordering_blocked(self):
        """Probing internal/sensitive fields via ?ordering=posted_by__user__password is rejected/ignored."""
        default_res = self.client.get("/api/jobs/")
        for payload in ["posted_by__user__password", "-posted_by__user__email", "id", "company__created_by__password"]:
            res = self.client.get(f"/api/jobs/?ordering={payload}")
            self.assertEqual(res.status_code, status.HTTP_200_OK)
            self.assertEqual([j["id"] for j in res.data["results"]], [j["id"] for j in default_res.data["results"]])


class JobLifecycleAndPermissionsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.emp_user = User.objects.create_user(
            username="job_emp", email="job_emp@example.com", password="StrongPassword123!", user_type="employer"
        )
        self.other_emp_user = User.objects.create_user(
            username="other_job_emp", email="other_job_emp@example.com", password="StrongPassword123!", user_type="employer"
        )
        self.seeker_user = User.objects.create_user(
            username="job_seeker", email="job_seeker@example.com", password="StrongPassword123!", user_type="jobseeker"
        )
        self.seeker_profile = JobSeekerProfile.objects.create(user=self.seeker_user, full_name="Seeker One")

        self.company = Company.objects.create(name="Job Corp", slug="job-corp", created_by=self.emp_user, is_verified=True)
        self.emp_profile = EmployerProfile.objects.create(user=self.emp_user, company=self.company, is_company_admin=True)
        self.other_emp_profile = EmployerProfile.objects.create(user=self.other_emp_user, company=self.company)
        self.category = JobCategory.objects.create(name="Engineering", slug="engineering")
        self.skill = Skill.objects.create(name="Python")

        self.published_job = Job.objects.create(
            title="Backend Developer",
            slug="backend-developer",
            company=self.company,
            posted_by=self.emp_profile,
            category=self.category,
            description="Django APIs",
            responsibilities="Build APIs",
            job_type="full-time",
            is_remote=True,
            salary_min=Decimal("120000.00"),
            status="published",
        )
        self.draft_job = Job.objects.create(
            title="Secret Draft Role",
            slug="secret-draft-role",
            company=self.company,
            posted_by=self.emp_profile,
            category=self.category,
            description="Unpublished",
            responsibilities="TBD",
            job_type="full-time",
            status="draft",
        )

    def test_only_published_jobs_visible_publicly(self):
        res = self.client.get("/api/jobs/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        slugs = [j["slug"] for j in res.data["results"]]
        self.assertIn("backend-developer", slugs)
        self.assertNotIn("secret-draft-role", slugs)

    def test_job_listing_pagination_page_size_20(self):
        """Published jobs endpoint paginates at 20 items per page using PageNumberPagination."""
        for idx in range(24):
            Job.objects.create(
                title=f"Paginated Role {idx}",
                slug=f"paginated-role-{idx}",
                company=self.company,
                posted_by=self.emp_profile,
                category=self.category,
                description="Desc",
                responsibilities="Resp",
                job_type="full-time",
                status="published",
            )

        res_p1 = self.client.get("/api/jobs/")
        self.assertEqual(res_p1.status_code, status.HTTP_200_OK)
        self.assertEqual(res_p1.data["count"], 25)
        self.assertEqual(len(res_p1.data["results"]), 20)
        self.assertIsNotNone(res_p1.data["next"])
        self.assertIsNone(res_p1.data["previous"])

        res_p2 = self.client.get("/api/jobs/?page=2")
        self.assertEqual(res_p2.status_code, status.HTTP_200_OK)
        self.assertEqual(res_p2.data["count"], 25)
        self.assertEqual(len(res_p2.data["results"]), 5)
        self.assertIsNone(res_p2.data["next"])
        self.assertIsNotNone(res_p2.data["previous"])

        res_invalid = self.client.get("/api/jobs/?page=99")
        self.assertEqual(res_invalid.status_code, status.HTTP_404_NOT_FOUND)

    def test_job_creation_permissions(self):
        payload = {
            "title": "DevOps Engineer",
            "category": self.category.id,
            "description": "Manage cloud infra",
            "responsibilities": "CI/CD and Kubernetes",
            "job_type": "full-time",
            "status": "published",
        }
        # Unauthenticated -> 401
        res_anon = self.client.post("/api/jobs/", payload)
        self.assertEqual(res_anon.status_code, status.HTTP_401_UNAUTHORIZED)

        # Jobseeker -> 403
        self.client.force_authenticate(user=self.seeker_user)
        res_seeker = self.client.post("/api/jobs/", payload)
        self.assertEqual(res_seeker.status_code, status.HTTP_403_FORBIDDEN)

        # Employer -> 201
        self.client.force_authenticate(user=self.emp_user)
        res_emp = self.client.post("/api/jobs/", payload)
        self.assertEqual(res_emp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res_emp.data["title"], "DevOps Engineer")

    def test_only_posting_employer_can_modify_or_delete_job(self):
        self.client.force_authenticate(user=self.other_emp_user)
        res_patch = self.client.patch(f"/api/jobs/{self.published_job.slug}/", {"title": "Hijacked"})
        self.assertEqual(res_patch.status_code, status.HTTP_403_FORBIDDEN)

        res_del = self.client.delete(f"/api/jobs/{self.published_job.slug}/")
        self.assertEqual(res_del.status_code, status.HTTP_403_FORBIDDEN)

        # Owner can update
        self.client.force_authenticate(user=self.emp_user)
        res_owner = self.client.patch(f"/api/jobs/{self.published_job.slug}/", {"title": "Senior Backend Developer"})
        self.assertEqual(res_owner.status_code, status.HTTP_200_OK)
        self.assertEqual(res_owner.data["title"], "Senior Backend Developer")

    def test_job_detail_increments_views_count(self):
        cache.clear()
        initial_views = self.published_job.views_count
        res = self.client.get(f"/api/jobs/{self.published_job.slug}/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.published_job.refresh_from_db()
        self.assertEqual(self.published_job.views_count, initial_views + 1)

    def test_job_detail_dedupes_refreshes_and_ignores_bots(self):
        """Atomic views_count skips bots/crawlers and deduplicates rapid refreshes per user/IP."""
        cache.clear()
        start_views = self.published_job.views_count

        # Bot request should not increment
        res_bot = self.client.get(
            f"/api/jobs/{self.published_job.slug}/",
            HTTP_USER_AGENT="Googlebot/2.1 (+http://www.google.com/bot.html)",
            HTTP_X_FORWARDED_FOR="198.51.100.1",
        )
        self.assertEqual(res_bot.status_code, status.HTTP_200_OK)
        self.published_job.refresh_from_db()
        self.assertEqual(self.published_job.views_count, start_views)

        # First human view from IP A increments by 1
        res_human1 = self.client.get(
            f"/api/jobs/{self.published_job.slug}/",
            HTTP_USER_AGENT="Mozilla/5.0",
            HTTP_X_FORWARDED_FOR="198.51.100.10",
        )
        self.assertEqual(res_human1.status_code, status.HTTP_200_OK)
        self.published_job.refresh_from_db()
        self.assertEqual(self.published_job.views_count, start_views + 1)

        # Refresh from same IP A does NOT increment again
        res_refresh = self.client.get(
            f"/api/jobs/{self.published_job.slug}/",
            HTTP_USER_AGENT="Mozilla/5.0",
            HTTP_X_FORWARDED_FOR="198.51.100.10",
        )
        self.assertEqual(res_refresh.status_code, status.HTTP_200_OK)
        self.published_job.refresh_from_db()
        self.assertEqual(self.published_job.views_count, start_views + 1)

        # Authenticated user view increments once and dedupes refreshes
        self.client.force_authenticate(user=self.seeker_user)
        self.client.get(f"/api/jobs/{self.published_job.slug}/", HTTP_USER_AGENT="Mozilla/5.0")
        self.client.get(f"/api/jobs/{self.published_job.slug}/", HTTP_USER_AGENT="Mozilla/5.0")
        self.published_job.refresh_from_db()
        self.assertEqual(self.published_job.views_count, start_views + 2)

    def test_job_delete_soft_closes_and_preserves_applications(self):
        """DELETE /api/jobs/<slug>/ sets status='closed' instead of cascading/deleting applications."""
        app = Application.objects.create(job=self.published_job, applicant=self.seeker_profile, status="applied")

        self.client.force_authenticate(user=self.emp_user)
        res_close = self.client.delete(f"/api/jobs/{self.published_job.slug}/")
        self.assertEqual(res_close.status_code, status.HTTP_200_OK)
        self.assertEqual(res_close.data["status"], "closed")

        # Job & application still exist in DB
        self.published_job.refresh_from_db()
        self.assertEqual(self.published_job.status, "closed")
        self.assertTrue(Application.objects.filter(pk=app.pk).exists())

        # Closed job excluded from public /api/jobs/ listing
        res_list = self.client.get("/api/jobs/")
        self.assertNotIn(self.published_job.slug, [j["slug"] for j in res_list.data["results"]])

        # Closing an already closed job returns 400
        res_again = self.client.delete(f"/api/jobs/{self.published_job.slug}/")
        self.assertEqual(res_again.status_code, status.HTTP_400_BAD_REQUEST)

    def test_save_and_unsave_job_flow(self):
        self.client.force_authenticate(user=self.seeker_user)
        res_save = self.client.post(f"/api/jobs/{self.published_job.slug}/save/")
        self.assertEqual(res_save.status_code, status.HTTP_201_CREATED)

        # Duplicate save rejected
        res_dup = self.client.post(f"/api/jobs/{self.published_job.slug}/save/")
        self.assertEqual(res_dup.status_code, status.HTTP_400_BAD_REQUEST)

        # List saved jobs
        res_list = self.client.get("/api/jobs/saved/")
        self.assertEqual(res_list.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_list.data), 1)

        # Unsave job
        res_unsave = self.client.delete(f"/api/jobs/{self.published_job.slug}/unsave/")
        self.assertEqual(res_unsave.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(SavedJob.objects.filter(jobseeker=self.seeker_profile, job=self.published_job).exists())

    def test_unverified_company_cannot_publish_until_verified(self):
        """Unverified companies can save drafts but receive 403 if trying to publish jobs."""
        unverified_user = User.objects.create_user(
            username="fake_razorpay", email="fake@example.com", password="StrongPassword123!", user_type="employer"
        )
        unverified_company = Company.objects.create(
            name="Razorpay Impersonator", slug="razorpay-impersonator", created_by=unverified_user
        )
        EmployerProfile.objects.create(user=unverified_user, company=unverified_company, is_company_admin=True)

        self.client.force_authenticate(user=unverified_user)
        publish_payload = {
            "title": "Senior Payments Engineer",
            "category": self.category.id,
            "description": "Payments infra",
            "responsibilities": "Build ledgers",
            "job_type": "full-time",
            "status": "published",
        }
        res_pub = self.client.post("/api/jobs/", publish_payload)
        self.assertEqual(res_pub.status_code, status.HTTP_403_FORBIDDEN)

        # Saving as draft is permitted
        draft_payload = {**publish_payload, "status": "draft"}
        res_draft = self.client.post("/api/jobs/", draft_payload)
        self.assertEqual(res_draft.status_code, status.HTTP_201_CREATED)
        draft_slug = res_draft.data["slug"]

        # Promoting draft to published while unverified is blocked
        res_promote = self.client.patch(f"/api/jobs/{draft_slug}/status/", {"status": "published"})
        self.assertEqual(res_promote.status_code, status.HTTP_403_FORBIDDEN)

        # Once verified by admin, publishing succeeds
        unverified_company.approve()
        res_promote_ok = self.client.patch(f"/api/jobs/{draft_slug}/status/", {"status": "published"})
        self.assertEqual(res_promote_ok.status_code, status.HTTP_200_OK)
        self.assertEqual(res_promote_ok.data["status"], "published")

    def test_auto_close_expired_jobs_task_and_command(self):
        """Background task and management command close only expired published jobs."""
        from datetime import date, timedelta
        from django.core.management import call_command
        from jobs.tasks import auto_close_expired_jobs

        yesterday = date.today() - timedelta(days=1)
        tomorrow = date.today() + timedelta(days=5)

        expired_job = Job.objects.create(
            title="Expired Role",
            slug="expired-role",
            company=self.company,
            posted_by=self.emp_profile,
            category=self.category,
            description="Old",
            responsibilities="Old",
            job_type="full-time",
            status="published",
            application_deadline=yesterday,
        )
        active_job = Job.objects.create(
            title="Active Future Role",
            slug="active-future-role",
            company=self.company,
            posted_by=self.emp_profile,
            category=self.category,
            description="Future",
            responsibilities="Future",
            job_type="full-time",
            status="published",
            application_deadline=tomorrow,
        )

        closed_count = auto_close_expired_jobs()
        self.assertEqual(closed_count, 1)

        expired_job.refresh_from_db()
        active_job.refresh_from_db()
        self.assertEqual(expired_job.status, "closed")
        self.assertEqual(active_job.status, "published")

        # Calling management command again finds 0 remaining expired jobs
        call_command("close_expired_jobs")


class ContentReportingAndAnalyticsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin_user = User.objects.create_user(
            username="report_admin",
            email="admin@jobcrest.com",
            password="StrongPassword123!",
            user_type="admin",
            is_staff=True,
        )
        self.user = User.objects.create_user(
            username="vigilant_user",
            email="reporter@example.com",
            password="StrongPassword123!",
            user_type="jobseeker",
        )
        self.emp_user = User.objects.create_user(
            username="scam_poster",
            email="scammer@example.com",
            password="StrongPassword123!",
            user_type="employer",
        )
        self.company = Company.objects.create(
            name="Suspicious LLC",
            slug="suspicious-llc",
            created_by=self.emp_user,
            is_verified=True,
        )
        self.emp_profile = EmployerProfile.objects.create(
            user=self.emp_user,
            company=self.company,
            is_company_admin=True,
        )
        self.category = JobCategory.objects.create(name="Design", slug="design")
        self.job = Job.objects.create(
            title="Suspicious Remote Designer",
            slug="suspicious-remote-designer",
            company=self.company,
            posted_by=self.emp_profile,
            category=self.category,
            description="Fee required to interview",
            responsibilities="Pay money",
            job_type="remote",
            status="published",
        )

    def test_report_job_submission(self):
        """Authenticated or anonymous users can file a moderation report for a job."""
        self.client.force_authenticate(user=self.user)
        payload = {
            "report_type": "job",
            "job_identifier": self.job.slug,
            "reason": "fraud_scam",
            "details": "They asked for $500 application fee via WhatsApp.",
        }
        res = self.client.post("/api/reports/", payload)
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["report_type"], "job")
        self.assertEqual(res.data["reason"], "fraud_scam")
        self.assertEqual(res.data["status"], "pending")

        from jobs.models import ContentReport
        self.assertTrue(ContentReport.objects.filter(job=self.job, reason="fraud_scam").exists())

    def test_report_company_submission(self):
        """Users can report a company for impersonation or policy violations."""
        payload = {
            "report_type": "company",
            "company_identifier": self.company.slug,
            "reason": "impersonation",
            "details": "Pretending to be Stripe.",
            "reporter_email": "anonymous@example.com",
        }
        res = self.client.post("/api/reports/", payload)
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["company_name"], "Suspicious LLC")

    def test_admin_reports_list_and_resolution(self):
        """Platform admins can view reports and take moderation actions such as closing the job."""
        from jobs.models import ContentReport
        report = ContentReport.objects.create(
            report_type="job",
            job=self.job,
            company=self.company,
            reporter=self.user,
            reason="fraud_scam",
            details="Scam job",
            status="pending",
        )

        # Non-admin cannot view reports
        self.client.force_authenticate(user=self.user)
        res_unauth = self.client.get("/api/admin/reports/")
        self.assertEqual(res_unauth.status_code, status.HTTP_403_FORBIDDEN)

        # Admin can view reports
        self.client.force_authenticate(user=self.admin_user)
        res_list = self.client.get("/api/admin/reports/?status=pending")
        self.assertEqual(res_list.status_code, status.HTTP_200_OK)

        # Admin takes action: close the job and resolve report
        res_action = self.client.patch(
            f"/api/admin/reports/{report.pk}/",
            {"action": "close_job", "admin_notes": "Confirmed scam, closed listing."},
        )
        self.assertEqual(res_action.status_code, status.HTTP_200_OK)
        self.assertEqual(res_action.data["status"], "action_taken")

        self.job.refresh_from_db()
        self.assertEqual(self.job.status, "closed")

    def test_admin_analytics_service_and_endpoints(self):
        """Analytics engine generates real-time platform KPIs for admin dashboard and API."""
        from config.analytics import get_platform_analytics

        data = get_platform_analytics()
        self.assertIn("users", data)
        self.assertIn("companies", data)
        self.assertIn("jobs", data)
        self.assertIn("applications", data)
        self.assertIn("moderation", data)
        self.assertGreaterEqual(data["users"]["total"], 3)
        self.assertGreaterEqual(data["jobs"]["total"], 1)

        # API endpoint returns same data for admin
        self.client.force_authenticate(user=self.admin_user)
        res_api = self.client.get("/api/admin/analytics/")
        self.assertEqual(res_api.status_code, status.HTTP_200_OK)
        self.assertIn("moderation", res_api.data)

        # Non-admin is blocked with 403
        self.client.force_authenticate(user=self.user)
        res_api_blocked = self.client.get("/api/admin/analytics/")
        self.assertEqual(res_api_blocked.status_code, status.HTTP_403_FORBIDDEN)

        # Admin HTML view returns 200 for staff
        self.client.force_login(self.admin_user)
        res_html = self.client.get("/admin/analytics/")
        self.assertEqual(res_html.status_code, status.HTTP_200_OK)
        self.assertIn(b"Platform Analytics", res_html.content)


class APIStructureDocsAndErrorEnvelopeTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_versioned_api_v1_and_openapi_docs(self):
        """Canonical /api/v1/ endpoints, OpenAPI schema, and Swagger UI respond 200 OK."""
        res_v1 = self.client.get("/api/v1/jobs/")
        self.assertEqual(res_v1.status_code, status.HTTP_200_OK)
        self.assertIn("results", res_v1.data)

        res_schema = self.client.get("/api/schema/")
        self.assertEqual(res_schema.status_code, status.HTTP_200_OK)
        self.assertIn(b"JobCrest API", res_schema.content)
        self.assertIn(b"/api/v1/jobs/", res_schema.content)

        res_docs = self.client.get("/api/docs/")
        self.assertEqual(res_docs.status_code, status.HTTP_200_OK)
        self.assertIn(b"swagger-ui", res_docs.content.lower())

    def test_consistent_error_envelope_format(self):
        """DRF/HTTP errors return uniform {success: False, detail, error: {code, status_code, message, details}}."""
        res_404 = self.client.get("/api/v1/jobs/non-existent-slug-9999/")
        self.assertEqual(res_404.status_code, status.HTTP_404_NOT_FOUND)
        self.assertFalse(res_404.data["success"])
        self.assertIn("detail", res_404.data)
        self.assertEqual(res_404.data["error"]["status_code"], 404)
        self.assertIn("code", res_404.data["error"])

        res_401 = self.client.post("/api/v1/jobs/", {"title": "Unauthorized"})
        self.assertEqual(res_401.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertFalse(res_401.data["success"])
        self.assertEqual(res_401.data["error"]["status_code"], 401)

    def test_job_search_works_on_active_backend(self):
        """Search query filters jobs across title, description, and requirements."""
        emp = User.objects.create_user(
            username="search_emp", email="search_emp@example.com", password="StrongPassword123!", user_type="employer"
        )
        comp = Company.objects.create(name="SearchCorp", slug="searchcorp", created_by=emp, is_verified=True)
        prof = EmployerProfile.objects.create(user=emp, company=comp)
        Job.objects.create(
            title="Kubernetes Architect",
            slug="k8s-arch",
            company=comp,
            posted_by=prof,
            description="Design distributed systems on AWS.",
            responsibilities="Lead infra",
            requirements="Helm and Terraform experience",
            job_type="full-time",
            status="published",
        )
        res = self.client.get("/api/v1/jobs/?search=Terraform")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["count"], 1)
        self.assertEqual(res.data["results"][0]["slug"], "k8s-arch")


class JobAlertSubscriptionAndDigestTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.seeker_user = User.objects.create_user(
            username="alert_seeker",
            email="alert_seeker@example.com",
            password="StrongPassword123!",
            user_type="jobseeker",
        )
        self.seeker_profile = JobSeekerProfile.objects.create(
            user=self.seeker_user,
            full_name="Alert Seeker",
        )
        self.emp_user = User.objects.create_user(
            username="alert_emp",
            email="alert_emp@example.com",
            password="StrongPassword123!",
            user_type="employer",
        )
        self.company = Company.objects.create(
            name="AlertCorp",
            slug="alertcorp",
            created_by=self.emp_user,
            is_verified=True,
        )
        self.emp_profile = EmployerProfile.objects.create(
            user=self.emp_user,
            company=self.company,
        )
        self.cat = JobCategory.objects.create(name="Backend Engineering", slug="backend-eng")
        self.matching_job = Job.objects.create(
            title="Senior Django Architect",
            slug="senior-django-arch",
            company=self.company,
            posted_by=self.emp_profile,
            category=self.cat,
            description="Scale Python microservices.",
            responsibilities="Build APIs",
            job_type="full-time",
            location="Bengaluru",
            is_remote=True,
            status="published",
        )
        self.non_matching_job = Job.objects.create(
            title="Sales Executive",
            slug="sales-exec",
            company=self.company,
            posted_by=self.emp_profile,
            description="Drive B2B revenue.",
            responsibilities="Close deals",
            job_type="full-time",
            location="Mumbai",
            is_remote=False,
            status="published",
        )

    def test_job_alert_crud_and_daily_email_digest(self):
        """Job seekers can create/update/delete alerts and receive matching daily digests."""
        from django.core import mail
        from jobs.tasks import send_daily_job_alerts

        self.client.force_authenticate(user=self.seeker_user)
        res_create = self.client.post(
            "/api/v1/jobs/alerts/",
            {
                "name": "Remote Django Roles",
                "search": "Django",
                "category": str(self.cat.uuid),
                "is_remote": True,
                "frequency": "daily",
            },
            format="json",
        )
        self.assertEqual(res_create.status_code, status.HTTP_201_CREATED)
        self.assertTrue(res_create.data["is_active"])
        alert_id = res_create.data["id"]

        res_list = self.client.get("/api/v1/jobs/alerts/")
        self.assertEqual(res_list.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_list.data), 1)
        self.assertEqual(res_list.data[0]["category_name"], "Backend Engineering")

        # Category UUID filter works on /api/v1/jobs/
        res_cat_filter = self.client.get(f"/api/v1/jobs/?category={self.cat.uuid}")
        self.assertEqual(res_cat_filter.status_code, status.HTTP_200_OK)
        self.assertEqual(res_cat_filter.data["count"], 1)

        # Daily digest email sends once per cooldown interval
        mail.outbox.clear()
        sent = send_daily_job_alerts()
        self.assertEqual(sent, 1)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("Senior Django Architect", mail.outbox[0].body)
        self.assertNotIn("Sales Executive", mail.outbox[0].body)

        # Second run inside 24h window skips without force=True
        self.assertEqual(send_daily_job_alerts(), 0)

        # Pause & delete alert
        res_patch = self.client.patch(f"/api/v1/jobs/alerts/{alert_id}/", {"is_active": False})
        self.assertEqual(res_patch.status_code, status.HTTP_200_OK)
        self.assertFalse(res_patch.data["is_active"])

        res_del = self.client.delete(f"/api/v1/jobs/alerts/{alert_id}/")
        self.assertEqual(res_del.status_code, status.HTTP_204_NO_CONTENT)


class SmartRecommendationsAndAIGuardTests(TestCase):
    def setUp(self):
        from accounts.models import JobSeekerSkill

        self.client = APIClient()
        self.emp_user = User.objects.create_user(
            username="smart_emp",
            email="smart_emp@example.com",
            password="StrongPassword123!",
            user_type="employer",
        )
        self.company = Company.objects.create(
            name="SmartTech",
            slug="smarttech",
            created_by=self.emp_user,
            is_verified=True,
        )
        self.emp_profile = EmployerProfile.objects.create(
            user=self.emp_user,
            company=self.company,
        )
        self.cat = JobCategory.objects.create(name="AI & Backend", slug="ai-backend")

        # Create 7 skills so we prove recommendations do NOT ignore skills past index 5
        self.skills = [Skill.objects.create(name=n) for n in [
            "Skill1", "Skill2", "Skill3", "Skill4", "Skill5", "Python", "Kubernetes"
        ]]

        self.seeker_user = User.objects.create_user(
            username="smart_seeker",
            email="smart_seeker@example.com",
            password="StrongPassword123!",
            user_type="jobseeker",
        )
        self.seeker_profile = JobSeekerProfile.objects.create(
            user=self.seeker_user,
            full_name="Smart Candidate",
            location="Bengaluru",
            experience_years=6,
            expected_ctc=Decimal("2500000.00"),
        )
        for sk in self.skills:
            JobSeekerSkill.objects.create(jobseeker=self.seeker_profile, skill=sk, proficiency="expert")

        self.best_job = Job.objects.create(
            title="Staff Python Kubernetes Architect",
            slug="staff-python-k8s",
            company=self.company,
            posted_by=self.emp_profile,
            category=self.cat,
            description="Lead distributed Python and Kubernetes systems.",
            responsibilities="Design architecture.",
            job_type="full-time",
            location="Bengaluru",
            is_remote=True,
            experience_min=4,
            experience_max=8,
            salary_min=Decimal("2200000.00"),
            salary_max=Decimal("3200000.00"),
            status="published",
        )
        self.best_job.skill_required.set([self.skills[5], self.skills[6]])

        self.weak_job = Job.objects.create(
            title="Junior Entry Support",
            slug="junior-entry-support",
            company=self.company,
            posted_by=self.emp_profile,
            category=self.cat,
            description="Support desk operations.",
            responsibilities="Answer tickets.",
            job_type="full-time",
            location="Kolkata",
            is_remote=False,
            experience_min=0,
            experience_max=1,
            salary_min=Decimal("300000.00"),
            salary_max=Decimal("500000.00"),
            status="published",
        )
        other_skill = Skill.objects.create(name="COBOL")
        self.weak_job.skill_required.set([other_skill])

    def test_multi_factor_recommendations_rank_skill_location_salary_fit(self):
        """Recommendations score skill overlap (beyond first 5), location, salary, and experience."""
        self.client.force_authenticate(user=self.seeker_user)
        res = self.client.get("/api/v1/jobs/recommended/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(res.data), 2)
        self.assertEqual(res.data[0]["slug"], self.best_job.slug)
        self.assertGreater(res.data[0]["match_score"], res.data[1]["match_score"])
        self.assertTrue(len(res.data[0]["match_reasons"]) >= 1)

    def test_ai_job_description_generator_and_llm_mock(self):
        """AI JD generator returns structured description/responsibilities/requirements with fallback & Grok/Groq support."""
        from unittest.mock import patch

        self.client.force_authenticate(user=self.emp_user)
        res_fallback = self.client.post(
            "/api/v1/jobs/ai/generate-description/",
            {
                "title": "Senior Backend Engineer",
                "category": str(self.cat.uuid),
                "location": "Bengaluru",
                "skills_required": [str(self.skills[5].uuid)],
            },
            format="json",
        )
        self.assertEqual(res_fallback.status_code, status.HTTP_200_OK)
        self.assertIn("Senior Backend Engineer", res_fallback.data["description"])
        self.assertTrue(bool(res_fallback.data["responsibilities"]))
        self.assertTrue(bool(res_fallback.data["requirements"]))

        with patch(
            "config.ai_service._call_grok_json",
            return_value=(
                {
                    "description": "Grok-crafted role summary.",
                    "responsibilities": "- Build resilient APIs.",
                    "requirements": "- 5+ years Python.",
                },
                {"used_llm": True, "provider": "groq-opensource", "model": "llama-3.3-70b-versatile"},
            ),
        ):
            res_llm = self.client.post(
                "/api/v1/jobs/ai/generate-description/",
                {"title": "AI Infrastructure Lead"},
                format="json",
            )
            self.assertEqual(res_llm.status_code, status.HTTP_200_OK)
            self.assertEqual(res_llm.data["description"], "Grok-crafted role summary.")
            self.assertTrue(res_llm.data["ai_meta"]["used_llm"])

    def test_duplicate_and_spam_detection_blocks_bad_postings(self):
        """Spam/scam jobs and near-identical company duplicates are flagged and blocked cleanly."""
        self.client.force_authenticate(user=self.emp_user)

        # Quality preflight detects duplicate against existing active job
        res_dup_check = self.client.post(
            "/api/v1/jobs/ai/check-quality/",
            {"title": "Staff Python Kubernetes Architect", "description": "Lead distributed Python and Kubernetes systems."},
            format="json",
        )
        self.assertEqual(res_dup_check.status_code, status.HTTP_200_OK)
        self.assertTrue(res_dup_check.data["is_duplicate"])

        # Duplicate creation blocked without allow_duplicate=True
        res_dup_post = self.client.post(
            "/api/v1/jobs/",
            {
                "title": "Staff Python Kubernetes Architect",
                "description": "Lead distributed Python and Kubernetes systems.",
                "responsibilities": "Design architecture.",
                "job_type": "full-time",
                "status": "published",
            },
            format="json",
        )
        self.assertEqual(res_dup_post.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(res_dup_post.data["quality_report"]["is_duplicate"])

        # Spam creation blocked unconditionally
        res_spam = self.client.post(
            "/api/v1/jobs/",
            {
                "title": "WORK FROM HOME DATA ENTRY NOW",
                "description": "Earn Rs 50000 per week from home! Pay Rs 999 registration fee to apply.",
                "responsibilities": "WhatsApp only us on bit.ly/scamlink.",
                "job_type": "part-time",
                "status": "published",
            },
            format="json",
        )
        self.assertEqual(res_spam.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(res_spam.data["quality_report"]["is_spam"])




