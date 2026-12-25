import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const BASE_URL = "http://localhost:5001";

async function main() {
  const email = process.env.TEST_EMAIL;
  const password = process.env.TEST_PASSWORD;
  const clientId = process.env.TEST_CLIENT_ID;

  if (!email || !password || !clientId) {
    throw new Error(
      "Set TEST_EMAIL, TEST_PASSWORD and TEST_CLIENT_ID before running.",
    );
  }

  const loginResponse = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  const loginData = await loginResponse.json();

  if (!loginResponse.ok) {
    throw new Error(`Login failed: ${loginData.message}`);
  }

  const cookie = loginResponse.headers.get("set-cookie");

  if (!cookie) {
    throw new Error(
      "Login succeeded but no authentication cookie was returned.",
    );
  }

  const cookieHeader = cookie.split(";")[0];

  console.log("Login successful.");

  const tempDir = fs.mkdtempSync(
    path.join(os.tmpdir(), "accountpilot-upload-test-"),
  );

  const txtPath = path.join(tempDir, "unsupported.txt");
  const largePath = path.join(tempDir, "oversized.pdf");

  try {
    fs.writeFileSync(txtPath, "AccountPilot upload security test.");

    const largeFile = fs.openSync(largePath, "w");
    fs.ftruncateSync(largeFile, 10 * 1024 * 1024 + 1);
    fs.closeSync(largeFile);

    async function upload(filePath, fileName, mimeType) {
      const form = new FormData();

      form.append("clientId", clientId);
      form.append("documentType", "OTHER");
      form.append(
        "file",
        new Blob([fs.readFileSync(filePath)], { type: mimeType }),
        fileName,
      );

      return fetch(`${BASE_URL}/api/documents`, {
        method: "POST",
        headers: { Cookie: cookieHeader },
        body: form,
      });
    }

    const txtResponse = await upload(txtPath, "unsupported.txt", "text/plain");

    console.log(
      `TXT rejection: HTTP ${txtResponse.status} ${
        txtResponse.status === 400 ? "PASS" : "CHECK"
      }`,
    );
    console.log(await txtResponse.json());

    const largeResponse = await upload(
      largePath,
      "oversized.pdf",
      "application/pdf",
    );

    console.log(
      `Oversized rejection: HTTP ${largeResponse.status} ${
        largeResponse.status === 413 ? "PASS" : "CHECK"
      }`,
    );
    console.log(await largeResponse.json());
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error("Test failed:", error.message);
  process.exitCode = 1;
});
