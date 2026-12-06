import { test, expect } from "@playwright/test";

const profile = {
  full_name: "Ana Pop",
  email: "ana@example.com",
  phone: "",
  summary: "Studentă cu proiecte React.",
  links: {},
  target_roles: ["Frontend developer"],
  location_preference: "Cluj",
  salary_expectation: "",
  skills: ["React"],
  experience: [],
  education: [],
  languages: [],
  is_complete: true,
};
const job = (id, score, complete = true) => ({
  id,
  title: `Frontend ${id}`,
  company: `Firma ${id}`,
  description: complete ? "React, echipă, aplicații web." : "",
  platform: "ejobs",
  location: "Cluj",
  apply_url: `https://example.com/${id}`,
  match_score: score,
  matched_skills: ["React"],
  match_reasoning: "React",
  description_complete: complete,
});

async function mockApi(page, calls) {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    calls.push(path);
    if (path === "/api/auth/login")
      return route.fulfill({
        json: {
          access_token: "t",
          token_type: "bearer",
          user: {
            id: "usr_ana",
            email: "ana@example.com",
            full_name: "Ana Pop",
          },
        },
      });
    if (path.startsWith("/api/dashboard/"))
      return route.fulfill({ json: { profile, applications: {} } });
    if (path === "/api/onboarding/start")
      return route.fulfill({
        json: {
          profile,
          history: [],
          ready_for_search: true,
          missing_fields: [],
          progress: null,
        },
      });
    if (path === "/api/jobs/search")
      return route.fulfill({
        json: {
          // b is the best match but has no description until details load.
          jobs: [
            job("a", 70),
            job("b", 90, false),
            job("c", 50),
            job("low", 10),
          ],
          sources: [],
        },
      });
    if (path.startsWith("/api/jobs/details/"))
      return route.fulfill({ json: job(path.split("/").pop(), 90) });
    if (path === "/api/tailor-job") {
      const body = route.request().postDataJSON();
      return route.fulfill({
        json: {
          headline: "",
          summary: "Rezumat",
          matched_skills: ["React"],
          experience: [],
          match_score: 80,
          match_reasoning: body.job_id,
        },
      });
    }
    if (path === "/api/applications/draft") {
      const body = route.request().postDataJSON();
      return route.fulfill({
        json: {
          job_data: {},
          tailored_cv: {},
          status: "ready",
          subject: `Candidatură ${body.job_id}`,
          cover_letter: `Bună ziua, aplic pentru ${body.job_id}.`,
        },
      });
    }
    if (path === "/api/applications/status")
      return route.fulfill({ json: { ok: true } });
    return route.fulfill({ status: 404, json: { detail: { message: path } } });
  });
}

test("account icon replaces header stats and agent prepares applications", async ({
  page,
  context,
}) => {
  const calls = [];
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await mockApi(page, calls);
  await page.goto("/auth");
  await page.getByLabel("Email", { exact: true }).fill("ana@example.com");
  await page.getByLabel("Parolă", { exact: true }).fill("secret123");
  await page
    .getByRole("button", { name: "Intră în cont", exact: true })
    .click();

  // Header: only the account avatar, no stat chips.
  const account = page.getByRole("link", { name: "Contul meu" });
  await expect(account).toHaveText("AP");
  await expect(page.getByLabel(/CV completat/)).toHaveCount(0);
  await account.click();
  await expect(page.getByText("ana@example.com")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Ieșire din cont" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Înapoi la hartă" }).click();

  // Agent: picks the 2 best matches (b needs its details), skips the low score.
  await page.getByRole("button", { name: "3", exact: true }).waitFor();
  await page
    .getByRole("button", { name: "Pornește agentul pentru 3 joburi" })
    .click();
  await expect(page.getByText(/Gata: 3 candidaturi pregătite/)).toBeVisible();
  expect(calls).toContain("/api/jobs/details/b");
  expect(calls.filter((p) => p === "/api/tailor-job")).toHaveLength(3);
  expect(calls.filter((p) => p === "/api/applications/draft")).toHaveLength(3);

  await page
    .getByRole("button", { name: "Verifică și trimite candidaturile" })
    .click();
  await expect(page.getByText("Bună ziua, aplic pentru b.")).toBeVisible();
  await expect(page.getByText("Firma low")).toHaveCount(0);

  // The user confirms each one.
  const popup = context.waitForEvent("page");
  await page
    .getByRole("button", { name: "Copiază mesajul și deschide anunțul" })
    .first()
    .click();
  expect((await popup).url()).toContain("https://example.com/");
  await page
    .getByRole("button", { name: "Am trimis candidatura" })
    .first()
    .click();
  await expect(page.getByText("Trimisă de tine").first()).toBeVisible();
  expect(errors).toEqual([]);
});
