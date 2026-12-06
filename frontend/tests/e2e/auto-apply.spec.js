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
    if (path === "/api/applications/submit") {
      const body = route.request().postDataJSON();
      return route.fulfill({
        json:
          body.job_id === "b"
            ? {
                status: "submitted",
                message: "Candidatura a fost trimisă.",
                url: "",
              }
            : {
                status: "needs_login",
                message: "Site-ul cere login. Loghează-te o dată.",
                url: "",
              },
      });
    }
    if (path === "/api/automation/login")
      return route.fulfill({
        json: { status: "needs_login", message: "ok", url: "" },
      });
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
  // Job ads open in a new tab: keep them offline.
  await context.route("https://example.com/**", (route) =>
    route.fulfill({ body: "<html><body>Anunț</body></html>" }),
  );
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

  // Agent: picks the 3 best matches (b needs its details), skips the low score,
  // then submits each on the job site.
  await page.getByRole("button", { name: "3", exact: true }).waitFor();
  await page
    .getByRole("button", { name: "Aplică automat la 3 joburi" })
    .click();
  await expect(page.getByText(/Gata: 1 din 3 trimise automat/)).toBeVisible();
  expect(calls).toContain("/api/jobs/details/b");
  expect(calls.filter((p) => p === "/api/tailor-job")).toHaveLength(3);
  expect(calls.filter((p) => p === "/api/applications/draft")).toHaveLength(3);
  expect(calls.filter((p) => p === "/api/applications/submit")).toHaveLength(3);

  await page.getByRole("button", { name: "Vezi candidaturile" }).click();
  await expect(page.getByText("Candidatura a fost trimisă.")).toBeVisible();
  await expect(page.getByLabel("Stadiu Firma b")).toHaveValue("applied");
  await expect(page.getByLabel("Stadiu Firma a")).toHaveValue("ready");
  await expect(page.getByText("Firma low")).toHaveCount(0);

  // A site that needs login: the user can retry automatically or apply by hand.
  await expect(
    page.getByText("Site-ul cere login. Loghează-te o dată.").first(),
  ).toBeVisible();
  const popup = context.waitForEvent("page");
  const firmaA = page.locator("article", { hasText: "Firma a" });
  await firmaA
    .getByRole("button", {
      name: "Aplic eu: copiază mesajul și deschide anunțul",
    })
    .click();
  expect((await popup).url()).toContain("https://example.com/");
  await firmaA.getByRole("button", { name: "Am trimis candidatura" }).click();
  await expect(page.getByLabel("Stadiu Firma a")).toHaveValue("applied");

  // Account page: connect a job site for the agent.
  await page.goto("/account");
  await page.getByRole("button", { name: "Conectează Hipo" }).click();
  expect(calls).toContain("/api/automation/login");
  expect(errors).toEqual([]);
});
