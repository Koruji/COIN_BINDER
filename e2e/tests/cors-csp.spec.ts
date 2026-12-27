import { createServer } from "node:http";
import { expect, test, type Page } from "@playwright/test";
import { API_URL, CLIENT_HTTPS_URL, CLIENT_URL } from "../env";
import { addExpense, closeDialog, createCategories, openExpenses, unique } from "./helpers";

const OTHER_SITE = "http://localhost:9999/";

function preflight(page: Page, origin: string) {
  return page.request.fetch(`${API_URL}/categories`, {
    method: "OPTIONS",
    headers: {
      Origin: origin,
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type,x-csrf-token",
    },
  });
}

function readProfile(page: Page) {
  return page.evaluate(async (url) => {
    try {
      const response = await fetch(url, { credentials: "include" });
      return response.status;
    } catch {
      return "blocked";
    }
  }, `${API_URL}/me`);
}

async function watchViolations(page: Page) {
  const violations: string[] = [];
  await page.exposeFunction("reportViolation", (violation: string) => violations.push(violation));
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      const { reportViolation } = window as unknown as {
        reportViolation: (violation: string) => void;
      };
      reportViolation(`${event.effectiveDirective} ${event.blockedURI}`);
    });
  });

  return violations;
}

test("answers the preflight of the client", async ({ page }) => {
  const response = await preflight(page, CLIENT_URL);
  const headers = response.headers();

  expect(response.status()).toBe(204);
  expect(headers["access-control-allow-origin"]).toBe(CLIENT_URL);
  expect(headers["access-control-allow-credentials"]).toBe("true");
  expect(headers["access-control-allow-methods"].split(",")).toEqual(
    expect.arrayContaining(["GET", "POST", "PUT", "DELETE"]),
  );
  expect(headers["access-control-allow-headers"].split(",")).toEqual(
    expect.arrayContaining(["content-type", "x-csrf-token"]),
  );
});

test("never allows another origin in the preflight", async ({ page }) => {
  const response = await preflight(page, "https://evil.example");

  expect(response.headers()["access-control-allow-origin"]).toBe(CLIENT_URL);
});

test("lets only the client read the api", async ({ page }) => {
  await page.goto("/");
  expect(await readProfile(page)).toBe(200);

  const otherSite = createServer((_, response) => response.end("Other site")).listen(9999);
  try {
    await page.goto(OTHER_SITE);
    expect(await readProfile(page)).toBe("blocked");
  } finally {
    otherSite.close();
  }
});

test("sends a strict csp with the page", async ({ page }) => {
  const response = await page.goto("/");
  const csp = response?.headers()["content-security-policy"] ?? "";
  const directives = csp.split(";").map((directive) => directive.trim());

  expect(directives).toEqual(
    expect.arrayContaining([
      "default-src 'self'",
      "script-src 'self'",
      `connect-src 'self' ${API_URL}`,
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "upgrade-insecure-requests",
    ]),
  );
});

test("forces https once the site is served over https", async ({ page }) => {
  const http = await page.request.get(CLIENT_URL);
  const https = await page.request.get(CLIENT_HTTPS_URL, { ignoreHTTPSErrors: true });
  const proxied = await page.request.get(CLIENT_URL, {
    headers: { "X-Forwarded-Proto": "https" },
  });
  const api = await page.request.get(`${API_URL}/health`);

  expect(http.headers()["strict-transport-security"]).toBeUndefined();
  expect(https.headers()["strict-transport-security"]).toBe("max-age=31536000");
  expect(proxied.headers()["strict-transport-security"]).toBe("max-age=31536000");
  expect(api.headers()["strict-transport-security"]).toBe("max-age=31536000");
});

test("uses the app without any csp violation", async ({ page }) => {
  const violations = await watchViolations(page);
  const category = unique("Csp");

  await createCategories(page, [category]);
  await openExpenses(page, category);
  await addExpense(page, "Pain", "2");
  await closeDialog(page);
  await page.goto("/history");
  await expect(page.getByText("Page en maintenance")).toBeVisible();
  await page.goto("/settings");
  await expect(page.getByText("Fiche perso")).toBeVisible();

  expect(violations).toEqual([]);
});

test("blocks injected scripts and requests to another site", async ({ page }) => {
  const violations = await watchViolations(page);
  await page.goto("/");

  await page.evaluate(async (url) => {
    const script = document.createElement("script");
    script.textContent = "document.title = 'hacked'";
    document.body.append(script);

    const container = document.createElement("div");
    container.innerHTML = `<img src="x" onerror="document.title = 'hacked'">`;
    document.body.append(container);

    await fetch(url, { mode: "no-cors" }).catch(() => undefined);
  }, OTHER_SITE);

  await expect
    .poll(() => [...violations].sort())
    .toEqual([`connect-src ${OTHER_SITE}`, "script-src-attr inline", "script-src-elem inline"]);
  await expect(page).not.toHaveTitle("hacked");
});
