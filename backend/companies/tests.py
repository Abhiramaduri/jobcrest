from django.test import TestCase
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status

from companies.models import Company, EmployerProfile

User = get_user_model()


class CompanyAndEmployerTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.emp_user = User.objects.create_user(
            username="comp_emp",
            email="comp_emp@example.com",
            password="StrongPassword123!",
            user_type="employer",
        )
        self.other_emp_user = User.objects.create_user(
            username="other_comp_emp",
            email="other_comp_emp@example.com",
            password="StrongPassword123!",
            user_type="employer",
        )
        self.seeker_user = User.objects.create_user(
            username="comp_seeker",
            email="comp_seeker@example.com",
            password="StrongPassword123!",
            user_type="jobseeker",
        )
        self.company = Company.objects.create(
            name="Acme Labs",
            slug="acme-labs",
            industry="Technology",
            location="Bengaluru",
            company_size="51-200",
            created_by=self.emp_user,
        )
        self.emp_profile = EmployerProfile.objects.create(
            user=self.emp_user,
            company=self.company,
            designation="VP Engineering",
            is_company_admin=True,
        )

    def test_public_company_list_and_detail(self):
        """Unauthenticated users can browse companies and view company details."""
        res_list = self.client.get("/api/companies/")
        self.assertEqual(res_list.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_list.data), 1)
        self.assertEqual(res_list.data[0]["name"], "Acme Labs")

        res_detail = self.client.get(f"/api/companies/{self.company.slug}/")
        self.assertEqual(res_detail.status_code, status.HTTP_200_OK)
        self.assertEqual(res_detail.data["industry"], "Technology")

    def test_create_company_permissions_and_admin_assignment(self):
        """Only employers can create a company, and creator automatically gets admin EmployerProfile."""
        payload = {
            "name": "Nova Systems",
            "industry": "FinTech",
            "location": "Hyderabad",
            "company_size": "11-50",
        }
        # Anonymous -> 401
        res_anon = self.client.post("/api/companies/", payload)
        self.assertEqual(res_anon.status_code, status.HTTP_401_UNAUTHORIZED)

        # Jobseeker -> 403
        self.client.force_authenticate(user=self.seeker_user)
        res_seeker = self.client.post("/api/companies/", payload)
        self.assertEqual(res_seeker.status_code, status.HTTP_403_FORBIDDEN)

        # Employer -> 201
        self.client.force_authenticate(user=self.other_emp_user)
        res_emp = self.client.post("/api/companies/", payload)
        self.assertEqual(res_emp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res_emp.data["name"], "Nova Systems")

        profile = EmployerProfile.objects.get(user=self.other_emp_user)
        self.assertTrue(profile.is_company_admin)
        self.assertEqual(profile.company.name, "Nova Systems")

    def test_only_company_creator_can_update_or_delete(self):
        """Non-owner employer receives 403 when modifying or deleting another user's company."""
        self.client.force_authenticate(user=self.other_emp_user)
        res_patch = self.client.patch(f"/api/companies/{self.company.slug}/", {"location": "Mumbai"})
        self.assertEqual(res_patch.status_code, status.HTTP_403_FORBIDDEN)

        res_delete = self.client.delete(f"/api/companies/{self.company.slug}/")
        self.assertEqual(res_delete.status_code, status.HTTP_403_FORBIDDEN)

        # Creator succeeds
        self.client.force_authenticate(user=self.emp_user)
        res_owner = self.client.patch(f"/api/companies/{self.company.slug}/", {"location": "Pune"})
        self.assertEqual(res_owner.status_code, status.HTTP_200_OK)
        self.assertEqual(res_owner.data["location"], "Pune")

    def test_employer_profile_retrieve_and_update(self):
        """Employer can read and update their own EmployerProfile."""
        self.client.force_authenticate(user=self.emp_user)
        res_get = self.client.get("/api/employer/profile/")
        self.assertEqual(res_get.status_code, status.HTTP_200_OK)
        self.assertEqual(res_get.data["designation"], "VP Engineering")

        res_patch = self.client.patch("/api/employer/profile/", {"designation": "CTO"})
        self.assertEqual(res_patch.status_code, status.HTTP_200_OK)
        self.assertEqual(res_patch.data["designation"], "CTO")

    def test_company_recruiters_list_and_admin_guard(self):
        """Company recruiters endpoint allows listing and restricts adding recruiters to company admins."""
        self.client.force_authenticate(user=self.emp_user)
        res_list = self.client.get(f"/api/companies/{self.company.slug}/recruiters/")
        self.assertEqual(res_list.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_list.data), 1)

        # Non-admin employer from same company cannot add recruiters
        non_admin_emp = User.objects.create_user(
            username="non_admin_recruiter", email="nonadmin@example.com", password="StrongPassword123!", user_type="employer"
        )
        EmployerProfile.objects.create(user=non_admin_emp, company=self.company, is_company_admin=False)
        self.client.force_authenticate(user=non_admin_emp)
        res_add = self.client.post(f"/api/companies/{self.company.slug}/recruiters/", {"designation": "HR"})
        self.assertEqual(res_add.status_code, status.HTTP_403_FORBIDDEN)

    def test_company_verification_admin_approval_and_rejection(self):
        """New companies default to pending; only admins can approve or reject them."""
        from notifications.models import Notification

        self.assertFalse(self.company.is_verified)
        self.assertEqual(self.company.verification_status, "pending")

        # Non-admin employer cannot list pending or verify
        self.client.force_authenticate(user=self.emp_user)
        res_pending_emp = self.client.get("/api/companies/pending/")
        self.assertEqual(res_pending_emp.status_code, status.HTTP_403_FORBIDDEN)

        res_verify_emp = self.client.patch(
            f"/api/companies/{self.company.slug}/verify/",
            {"action": "approve"},
        )
        self.assertEqual(res_verify_emp.status_code, status.HTTP_403_FORBIDDEN)

        # Admin user can list pending and approve
        admin_user = User.objects.create_user(
            username="platform_admin",
            email="admin@jobcrest.com",
            password="StrongPassword123!",
            user_type="admin",
            is_staff=True,
        )
        self.client.force_authenticate(user=admin_user)

        res_pending = self.client.get("/api/companies/pending/")
        self.assertEqual(res_pending.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_pending.data), 1)
        self.assertEqual(res_pending.data[0]["slug"], self.company.slug)

        res_approve = self.client.patch(
            f"/api/companies/{self.company.slug}/verify/",
            {"action": "approve", "notes": "Domain & incorporation verified."},
        )
        self.assertEqual(res_approve.status_code, status.HTTP_200_OK)
        self.assertTrue(res_approve.data["is_verified"])
        self.assertEqual(res_approve.data["verification_status"], "approved")

        self.company.refresh_from_db()
        self.assertTrue(self.company.is_verified)
        self.assertEqual(self.company.verified_by, admin_user)
        self.assertTrue(
            Notification.objects.filter(user=self.emp_user, title__icontains="Company Verified").exists()
        )

        # Admin can also reject with notes
        res_reject = self.client.patch(
            f"/api/companies/{self.company.slug}/verify/",
            {"action": "reject", "notes": "Could not verify official domain."},
        )
        self.assertEqual(res_reject.status_code, status.HTTP_200_OK)
        self.assertFalse(res_reject.data["is_verified"])
        self.assertEqual(res_reject.data["verification_status"], "rejected")
        self.assertTrue(
            Notification.objects.filter(user=self.emp_user, title__icontains="Rejected").exists()
        )

    def test_company_reviews_crud_summary_and_helpful_votes(self):
        """Job seekers can review companies, update/delete own reviews, and vote helpful; aggregates reflect cleanly."""
        second_seeker = User.objects.create_user(
            username="second_reviewer",
            email="second_rev@example.com",
            password="StrongPassword123!",
            user_type="jobseeker",
        )

        # Employer cannot submit review (IsJobSeeker)
        self.client.force_authenticate(user=self.emp_user)
        res_emp = self.client.post(
            f"/api/v1/companies/{self.company.slug}/reviews/",
            {"rating": 5, "title": "Self review", "pros": "All", "cons": "None"},
            format="json",
        )
        self.assertEqual(res_emp.status_code, status.HTTP_403_FORBIDDEN)

        # Jobseeker submits 5-star review
        self.client.force_authenticate(user=self.seeker_user)
        res_create = self.client.post(
            f"/api/v1/companies/{self.company.slug}/reviews/",
            {
                "rating": 5,
                "title": "Great engineering ownership",
                "pros": "Strong mentorship and architecture standards.",
                "cons": "Fast-paced sprint deadlines.",
                "role_title": "Backend Engineer",
                "employment_status": "current",
                "is_recommended": True,
            },
            format="json",
        )
        self.assertEqual(res_create.status_code, status.HTTP_201_CREATED)
        rev_id = res_create.data["id"]

        # Duplicate review by same user rejected cleanly
        res_dup = self.client.post(
            f"/api/v1/companies/{self.company.slug}/reviews/",
            {"rating": 4, "title": "Another", "pros": "Good", "cons": "Busy"},
            format="json",
        )
        self.assertEqual(res_dup.status_code, status.HTTP_400_BAD_REQUEST)

        # Second seeker adds a 3-star review & marks first helpful
        self.client.force_authenticate(user=second_seeker)
        res_second = self.client.post(
            f"/api/v1/companies/{self.company.slug}/reviews/",
            {
                "rating": 3,
                "title": "Solid but intense",
                "pros": "Smart peers",
                "cons": "Long hours",
                "employment_status": "former",
                "is_recommended": False,
            },
            format="json",
        )
        self.assertEqual(res_second.status_code, status.HTTP_201_CREATED)

        res_helpful = self.client.post(f"/api/v1/companies/{self.company.slug}/reviews/{rev_id}/helpful/")
        self.assertEqual(res_helpful.status_code, status.HTTP_200_OK)
        self.assertEqual(res_helpful.data["helpful_count"], 1)

        # Cannot edit another user's review
        res_forbid_edit = self.client.patch(
            f"/api/v1/companies/{self.company.slug}/reviews/{rev_id}/",
            {"rating": 1},
            format="json",
        )
        self.assertEqual(res_forbid_edit.status_code, status.HTTP_403_FORBIDDEN)

        # Public summary & company detail include accurate rating aggregates
        self.client.force_authenticate(user=None)
        res_reviews = self.client.get(f"/api/v1/companies/{self.company.slug}/reviews/")
        self.assertEqual(res_reviews.status_code, status.HTTP_200_OK)
        self.assertEqual(res_reviews.data["summary"]["average_rating"], 4.0)
        self.assertEqual(res_reviews.data["summary"]["reviews_count"], 2)
        self.assertEqual(res_reviews.data["summary"]["recommend_percentage"], 50)

        res_company = self.client.get(f"/api/v1/companies/{self.company.slug}/")
        self.assertEqual(res_company.status_code, status.HTTP_200_OK)
        self.assertEqual(res_company.data["average_rating"], 4.0)
        self.assertEqual(res_company.data["reviews_count"], 2)

        # Author can edit and delete their review
        self.client.force_authenticate(user=self.seeker_user)
        res_edit = self.client.patch(
            f"/api/v1/companies/{self.company.slug}/reviews/{rev_id}/",
            {"rating": 4},
            format="json",
        )
        self.assertEqual(res_edit.status_code, status.HTTP_200_OK)
        self.assertEqual(res_edit.data["rating"], 4)

        res_del = self.client.delete(f"/api/v1/companies/{self.company.slug}/reviews/{rev_id}/")
        self.assertEqual(res_del.status_code, status.HTTP_204_NO_CONTENT)
