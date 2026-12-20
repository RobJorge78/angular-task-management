import { randomBytes, randomUUID } from 'node:crypto';

const baseUrl = new URL(
  process.argv[2] ?? 'http://localhost:4200'
);

if (
  baseUrl.protocol !== 'http:' ||
  !['localhost', '127.0.0.1'].includes(baseUrl.hostname)
) {
  throw new Error('This demo script is for local development only.');
}

const email = `demo-${randomUUID().slice(0, 8)}@taskflow.example`;
const password = `Demo-${randomBytes(16).toString('hex')}!`;

let accessToken;

async function post(path, body) {
  const headers = {
    'Content-Type': 'application/json'
  };

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const response = await fetch(new URL(path, baseUrl), {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000)
  });

  if (!response.ok) {
    throw new Error(`POST ${path} returned HTTP ${response.status}`);
  }

  return response.json();
}

function dueDate(offset) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

async function main() {
  const auth = await post('/api/auth/register', {
    fullName: 'TaskFlow Demo User',
    email,
    password
  });

  accessToken = auth.accessToken;

  console.log('\nDemo account created.');
  console.log(`Email: ${email}`);
  console.log(`Password: ${password}`);
  console.log('Keep these local demo credentials private.\n');

  const website = await post('/api/projects', {
    name: 'Website Refresh',
    description: 'Modernize the company website and improve usability.'
  });

  const release = await post('/api/projects', {
    name: 'Product Release',
    description: 'Prepare the next application release.'
  });

  const tasks = [
    {
      title: 'Review website requirements',
      description: 'Gather requirements and identify key improvements.',
      status: 'COMPLETED',
      priority: 'HIGH',
      dueDate: dueDate(-5),
      projectId: website.id
    },
    {
      title: 'Create interface wireframes',
      description: 'Design responsive desktop and mobile layouts.',
      status: 'COMPLETED',
      priority: 'MEDIUM',
      dueDate: dueDate(-2),
      projectId: website.id
    },
    {
      title: 'Implement navigation',
      description: 'Build accessible navigation components.',
      status: 'IN_PROGRESS',
      priority: 'HIGH',
      dueDate: dueDate(4),
      projectId: website.id
    },
    {
      title: 'Review accessibility',
      description: 'Check keyboard navigation and form labels.',
      status: 'TODO',
      priority: 'MEDIUM',
      dueDate: dueDate(-3),
      projectId: website.id
    },
    {
      title: 'Run regression tests',
      description: 'Verify existing application workflows.',
      status: 'IN_PROGRESS',
      priority: 'HIGH',
      dueDate: dueDate(2),
      projectId: release.id
    },
    {
      title: 'Update release notes',
      description: 'Document changes and known limitations.',
      status: 'TODO',
      priority: 'LOW',
      dueDate: dueDate(-1),
      projectId: release.id
    },
    {
      title: 'Prepare release checklist',
      description: 'Confirm testing and deployment readiness.',
      status: 'TODO',
      priority: 'MEDIUM',
      dueDate: dueDate(7),
      projectId: release.id
    },
    {
      title: 'Review technical documentation',
      description: 'Check installation and troubleshooting instructions.',
      status: 'TODO',
      priority: 'LOW',
      dueDate: dueDate(10),
      projectId: null
    }
  ];

  for (const task of tasks) {
    await post('/api/tasks', task);
    console.log(`Created task: ${task.title}`);
  }

  console.log('\nDemo data created successfully.');
  console.log('Projects: 2');
  console.log('Tasks: 8');
  console.log(`Open ${baseUrl.href} and log in with the demo account.`);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
