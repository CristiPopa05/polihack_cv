import { test, expect } from "@playwright/test";

const labels = [
  "Date de contact",
  "Rol și locație",
  "Experiență",
  "Proiecte",
  "Voluntariat",
  "Studii și calificări",
  "Competențe",
  "Preferințe",
];
const keys = [
  "contact",
  "direction",
  "experience",
  "projects",
  "volunteering",
  "education",
  "skills",
  "preferences",
];
async function mockCareer(page, badFile = false) {
  const profile = {
    full_name: "Ana",
    email: "",
    phone: "",
    summary: "",
    links: {},
    target_roles: [],
    location_preference: "",
    salary_expectation: "",
    skills: [],
    experience: [],
    education: [],
    languages: [],
    is_complete: false,
  };
  const history = [
    { role: "assistant", content: "Completează datele de contact pentru CV." },
  ];
  let step = 0;
  const state = () => ({
    profile,
    history,
    ready_for_search: step === 8,
    missing_fields: keys.slice(step),
    progress: {
      percent: Math.round((step / 8) * 100),
      completed: step,
      total: 8,
      remaining: 8 - step,
      current_section: keys[step] || null,
      current_label: labels[step] || "CV pregătit",
      question: "Întrebarea următoare",
      can_skip: [3, 4, 5, 7].includes(step),
      can_mark_none: [2, 3, 4].includes(step),
      suggested_skills: step === 6 ? ["Relații cu clienții", "Organizare"] : [],
      steps: keys.map((key, index) => ({
        key,
        label: labels[index],
        description: labels[index],
        status:
          index < step ? "completed" : index === step ? "current" : "pending",
      })),
    },
  });
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.startsWith("/api/dashboard/"))
      return route.fulfill({ json: { profile, applications: {} } });
    if (path === "/api/auth/register")
      return route.fulfill({
        status: 201,
        json: {
          access_token: "test-token",
          token_type: "bearer",
          user: {
            id: "usr_test",
            email: "ana@example.com",
            full_name: "Ana",
            fullName: "Ana",
          },
        },
      });
    if (path === "/api/onboarding/start")
      return route.fulfill({ json: state() });
    if (path === "/api/cv/upload" && badFile)
      return route.fulfill({
        status: 422,
        json: { detail: { message: "PDF-ul nu poate fi citit." } },
      });
    if (path === "/api/onboarding/section") {
      const body = route.request().postDataJSON();
      if (body.section === "contact")
        Object.assign(profile, {
          full_name: body.full_name,
          email: body.email,
          phone: body.phone,
        });
      if (body.section === "direction")
        Object.assign(profile, {
          target_roles: [body.target_role],
          location_preference: body.location,
        });
      if (body.section === "skills")
        Object.assign(profile, { skills: body.skills, is_complete: true });
      step++;
      history.push({
        role: "assistant",
        content:
          step === 8 ? "Datele sunt confirmate." : `Urmează: ${labels[step]}`,
      });
      return route.fulfill({ json: state() });
    }
    return route.fulfill({
      status: 404,
      json: { detail: { message: "Unexpected route" } },
    });
  });
}
async function start(page) {
  await page.goto("/auth");
  await page.getByRole("tab", { name: "Cont nou", exact: true }).click();
  await page.getByLabel("Nume complet", { exact: true }).fill("Ana");
  await page.getByLabel("Email", { exact: true }).fill("ana@example.com");
  await page.getByLabel("Parolă", { exact: true }).fill("secret123");
  await page
    .getByRole("button", { name: "Creează contul", exact: true })
    .click();
  // After login the journey map opens; step 1 is the CV.
  await page.getByRole("link", { name: "Pasul 1: CV", exact: true }).click();
}
test("structured sections show real progress and require skill confirmation", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await mockCareer(page);
  await start(page);
  await expect(page.getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "0",
  );
  await page.getByLabel("Email", { exact: true }).fill("ana@example.com");
  await page.getByLabel("Număr de telefon").fill("+40 700 000 000");
  await page
    .getByRole("button", { name: "Confirmă datele de contact" })
    .click();
  await page.getByLabel("Rolul sau ocupația dorită").fill("Lucrător comercial");
  await page
    .getByLabel("Orașul sau zona în care vrei să lucrezi")
    .fill("București");
  await page.getByRole("button", { name: "Confirmă rolul și locația" }).click();
  await page
    .getByRole("button", { name: "Încă nu am experiență profesională" })
    .click();
  await page.getByRole("button", { name: "Nu am proiecte de adăugat" }).click();
  await page.getByRole("button", { name: "Nu am făcut voluntariat" }).click();
  await page
    .getByRole("button", { name: "Prefer să omit această secțiune" })
    .click();
  await expect(
    page.getByRole("button", { name: "Confirmă competențele mele" }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Relații cu clienții", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirmă competențele mele" })
    .click();
  await page
    .getByRole("button", { name: "Prefer să omit această secțiune" })
    .click();
  await expect(page.getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "100",
  );
  await expect(
    page.getByRole("button", { name: "Creează CV-ul meu", exact: true }),
  ).toBeEnabled();
  expect(errors).toEqual([]);
});
test("invalid imports remain visible without fabricating a completed CV", async ({
  page,
}) => {
  await mockCareer(page, true);
  await start(page);
  await page.getByRole("tab", { name: "Am un CV" }).click();
  await page.getByLabel("Fișier CV").setInputFiles({
    name: "invalid.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("invalid"),
  });
  await expect(page.getByRole("alert")).toContainText(
    "PDF-ul nu poate fi citit.",
  );
  await expect(page.getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "0",
  );
});
