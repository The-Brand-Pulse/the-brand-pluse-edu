import { expect, test, type Page } from '@playwright/test';
import { docx, fixture, pdf } from '../files';

const root = '/resume-intelligence';
async function start(page: Page) {
  await page.goto(root);
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  const code = await page.locator('.ri-code code').innerText();
  await page.getByRole('button', { name: 'I saved it, continue' }).click();
  await expect(page.getByRole('heading', { name: 'No reports yet' })).toBeVisible();
  return code;
}
async function add(page: Page, name: string, buffer: Buffer, mimeType = 'application/pdf') {
  if (!page.url().endsWith('/resumes')) await page.goto(`${root}/resumes`);
  await page.getByRole('checkbox').check();
  await page.locator('input[type=file]').setInputFiles({ name, mimeType, buffer });
  return page.locator('.ri-files li').first();
}
async function addJob(page: Page, name: string) {
  await page.goto(`${root}/jobs?new=1`);
  await page.getByLabel('Job post').fill(fixture(name));
  await page.getByRole('button', { name: 'Find the skills', exact: true }).click();
  await expect(page.getByText(/Found \d+ skills/)).toBeVisible();
}

test('a candidate goes from a resume to a report and better lines', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const code = await start(page);
  await expect(await add(page, 'weak.pdf', pdf(fixture('weak-projects')))).toContainText('Added for Tanvi Deshmukh');
  await page.getByRole('button', { name: 'What we read' }).click();
  await expect(page.locator('.ri-facts')).toContainText('B.Sc. Computer Science');

  await addJob(page, 'job-data-analyst');
  await expect(page.locator('.ri-chips').first()).toContainText('Power BI or Tableau');
  // The person corrects what was found
  await page.getByRole('button', { name: 'Remove Statistics' }).click();
  await page.getByLabel('Add to required skills').fill('Python');
  await page.getByLabel('Add to required skills').press('Enter');
  await page.getByRole('button', { name: 'Save and choose resumes' }).click();

  await page.getByLabel(/Tanvi Deshmukh/).check();
  await page.getByLabel(/Also read with the AI model/).uncheck();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.getByRole('link', { name: 'Open the report' }).click();
  await expect(page.getByRole('heading', { name: 'Tanvi Deshmukh' })).toBeVisible();
  await expect(page.getByText('It is not a chance of getting the job')).toBeVisible();
  await expect(page.getByRole('row', { name: /Excel Missing/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /SQL Only listed/ })).toBeVisible();
  await page.getByText(/Counts for .* See how/).first().click();
  await expect(page.getByText(/Average over \d+ required skills/)).toBeVisible();
  await expect(page.getByText('Weakly described').first()).toBeVisible();

  await page.getByRole('link', { name: /Improve this resume/ }).click();
  const line = page.locator('.ri-improve > li', { hasText: 'Worked on machine learning project' });
  await expect(line).toContainText('[Built / Tested / Analysed] machine learning project');
  await line.getByLabel('Your version').fill('Built a spam filter in Python');
  await line.getByRole('button', { name: 'Save' }).click();
  await expect(line).toContainText('Saved.');
  await page.reload();
  await expect(page.locator('.ri-improve > li', { hasText: 'Worked on machine learning project' }).getByLabel('Your version')).toHaveValue('Built a spam filter in Python');

  // The workspace opens again on another device with the code, and only with the code
  await page.goto(`${root}/access`);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByLabel('Access code').fill('WRONG-CODE');
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'does not work' })).toBeVisible();
  await page.getByLabel('Access code').fill(code.toLowerCase());
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await page.goto(`${root}/history`);
  await expect(page.getByRole('link', { name: 'Tanvi Deshmukh' })).toBeVisible();

  // Deleting the resume removes its reports too
  await page.goto(`${root}/resumes`);
  await page.getByRole('button', { name: /^Delete/ }).click();
  await page.getByRole('button', { name: 'Yes, delete' }).click();
  await expect(page.getByRole('heading', { name: 'No resumes yet' })).toBeVisible();
  await page.goto(`${root}/history`);
  await expect(page.getByRole('heading', { name: 'No reports yet' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('AI reading, a second report and the comparison of both', async ({ page }) => {
  await start(page);
  await expect(await add(page, 'analyst.docx', docx(fixture('data-analyst')), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')).toContainText('Added for Sana Shaikh');
  await addJob(page, 'job-data-analyst');
  await page.getByRole('button', { name: 'Save and choose resumes' }).click();
  await page.getByLabel(/Sana Shaikh/).check();
  await expect(page.getByLabel(/Also read with the AI model/)).toBeChecked();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.getByRole('link', { name: 'Open the report' }).click();
  await expect(page.getByText('Read with rules and qwen3:4b')).toBeVisible();
  await expect(page.getByText('Selenium Grid')).toHaveCount(0);

  await page.goto(`${root}/screen`);
  await page.getByLabel(/Sana Shaikh/).check(); await page.getByLabel(/Data Analyst/).check();
  await page.getByLabel(/Also read with the AI model/).uncheck();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Open the report' })).toBeVisible();
  await page.goto(`${root}/history`);
  await expect(page.getByRole('checkbox')).toHaveCount(2);
  for (const box of await page.getByRole('checkbox').all()) await box.check();
  await page.getByRole('button', { name: 'Compare these two' }).click();
  await expect(page.getByRole('heading', { name: 'What changed' })).toBeVisible();
  await expect(page.getByText('Only one of them was read with AI.')).toBeVisible();
});

test('files that cannot be read are refused with a reason', async ({ page }) => {
  await start(page);
  await page.goto(`${root}/resumes`);
  await page.locator('input[type=file]').setInputFiles({ name: 'a.pdf', mimeType: 'application/pdf', buffer: pdf(fixture('fresher')) });
  await expect(page.getByText('Tick this box first')).toBeVisible();
  await expect(await add(page, 'scan.pdf', pdf(''))).toContainText('probably a scan or a picture');
  await expect(await add(page, 'broken.pdf', Buffer.from('%PDF-1.4 broken'))).toContainText('could not open this file');
  await expect(await add(page, 'photo.png', Buffer.from('x'), 'image/png')).toContainText('Choose a PDF or a Word');
  await expect(await add(page, 'fresher.pdf', pdf(fixture('fresher')))).toContainText('Added for Meera Kulkarni');
  await expect(await add(page, 'again.pdf', pdf(fixture('fresher')))).toContainText('You already added this file');
});

test('the existing pages still work', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const [path, title] of [['/', /.+/], ['/tools', 'Free tools'], ['/learn/python', 'Python'], ['/roadmap', /.+/], ['/job-ready-pack', /.+/], ['/privacy', 'Privacy']] as const) { await page.goto(path); await expect(page.getByRole('heading', { level: 1 }).first()).toHaveText(title); }
  await page.goto('/tools/resume-check');
  await page.locator('input[type=file]').setInputFiles({ name: 'a.pdf', mimeType: 'application/pdf', buffer: pdf(fixture('fresher')) });
  await expect(page.getByRole('status')).toContainText('a.pdf, 1 page');
  await page.getByLabel('Role').selectOption('frontend');
  await page.getByRole('button', { name: 'Check my resume' }).click();
  await expect(page.getByRole('heading', { name: 'Words for Frontend Developer' })).toBeVisible();
  expect((await page.goto('/no-such-page'))?.status()).toBe(404);
  expect(errors).toEqual([]);
});
