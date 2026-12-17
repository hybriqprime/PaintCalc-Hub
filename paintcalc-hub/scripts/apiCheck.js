require('dotenv').config();

const BASE = `http://localhost:${process.env.PORT || 5000}/api`;
let token = '';
let failures = 0;

// Sends a request to our own API and returns the JSON answer
async function api(method, path, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(BASE + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new Error(`${method} ${path} did not return JSON (status ${response.status}): ${text.slice(0, 200)}`);
  }

  if (!response.ok) {
    throw new Error(`${method} ${path} failed (${response.status}): ${data.message}`);
  }
  return data;
}

// Stops with a clear message if the server's answer is missing something
function expect(value, description, fullAnswer) {
  if (value === undefined || value === null) {
    throw new Error(`Unexpected answer: ${description} is missing.\nThe server sent: ${JSON.stringify(fullAnswer).slice(0, 400)}`);
  }
  return value;
}

// Prints PASS or FAIL for one check
function check(label, passed, detail) {
  if (!passed) failures++;
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${label}  (${detail})`);
}

// FAKE product for testing only. Not real paint data.
const TEST_PRODUCT = {
  brand: 'TEST',
  name: 'Fake Paint',
  surfaceTypes: ['interior_wall'],
  spreadingRate: 10,
  isVerified: true,
  packSizes: [
    { litres: 1, price: 1000 },
    { litres: 4, price: 3500 },
    { litres: 20, price: 15000 },
  ],
  technicalSource: 'TEST ONLY - delete me',
  active: true,
};

async function run() {
  // 1. Log in as admin
  const login = await api('POST', '/auth/login', {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  token = expect(login.token, 'token', login);
  check('Admin login', true, 'token received');

  // 2. Make sure the fake test product exists, is active, and has the test values
  const list = await api('GET', '/products?all=true');
  const products = expect(list.products, 'products list from GET /products?all=true', list);
  const existing = products.find((p) => p.brand === 'TEST' && p.name === 'Fake Paint');
  const saved = existing
    ? await api('PUT', `/products/${existing._id}`, TEST_PRODUCT)
    : await api('POST', '/products', TEST_PRODUCT);
  const productId = expect(saved.product && saved.product._id, 'product id', saved);
  check('Test product ready', true, productId);

  // 3. Create a project
  const created = await api('POST', '/projects', {
    clientName: 'Test Client',
    clientPhone: '08000000000',
    location: 'Lagos',
    rooms: [
      { name: 'Bedroom', length: 4, width: 3, height: 2.7, doors: 1, windows: 2, surfaceType: 'interior_wall', coats: 2 },
    ],
    selectedProducts: [{ surfaceType: 'interior_wall', product: productId }],
    labourCost: 20000,
    sundriesCost: 5000,
  });
  const projectId = expect(created.project && created.project._id, 'project id', created);
  check('Project created', true, projectId);

  // 4. Estimate the saved project
  const result = await api('POST', `/projects/${projectId}/estimate`);
  const estimate = expect(result.estimate, 'estimate', result);
  const material = estimate.materials[0];
  check('Litres with wastage', material.litresWithWastage === 7.27, `got ${material.litresWithWastage}, expected 7.27`);
  check('Tins', material.packs.length === 1 && material.packs[0].litres === 4 && material.packs[0].quantity === 2, JSON.stringify(material.packs.map((p) => `${p.quantity} x ${p.litres}L`)));
  check('Material cost', estimate.totals.totalMaterialCost === 7000, `got ${estimate.totals.totalMaterialCost}, expected 7000`);
  check('Project total', estimate.totals.totalProjectCost === 32000, `got ${estimate.totals.totalProjectCost}, expected 32000`);

  // 5. Make the quotation
  const made = await api('POST', `/projects/${projectId}/quotation`, {
    notes: 'Test quotation',
    validDays: 14,
  });
  const quotation = expect(made.quotation, 'quotation', made);
  check('Quotation number format', /^PCH-\d{4}$/.test(quotation.quotationNumber), quotation.quotationNumber);
  check('Quotation total', quotation.total === 32000, `got ${quotation.total}, expected 32000`);
  check('Quotation lines', quotation.lineItems.length === 3, `got ${quotation.lineItems.length}, expected 3 (tins, labour, sundries)`);

  // 6. Snapshot check: changing the project must NOT change the quotation
  await api('PUT', `/projects/${projectId}`, { labourCost: 99999 });
  const again = await api('GET', `/quotations/${quotation._id}`);
  check('Quotation unchanged after project edit', again.quotation.total === 32000, `got ${again.quotation.total}, expected 32000`);
  const projectNow = await api('GET', `/projects/${projectId}`);
  check('Project totals cleared after edit', projectNow.project.totalProjectCost === null, `got ${projectNow.project.totalProjectCost}, expected null`);

  // 7. Clean up what we can
  await api('DELETE', `/projects/${projectId}`);
  await api('PUT', `/products/${productId}`, { active: false });
  console.log('\nCleanup: test project deleted, test product deactivated.');
  console.log(`The test quotation ${quotation.quotationNumber} stays in the database. Delete it in Atlas before real use.`);

  console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

run().catch((error) => {
  console.error('\nTest stopped:', error.message);
  process.exit(1);
});