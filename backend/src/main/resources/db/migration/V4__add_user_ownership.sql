
-- Add ownership columns
ALTER TABLE projects ADD COLUMN owner_id BIGINT;
ALTER TABLE tasks ADD COLUMN owner_id BIGINT;

-- Assign existing sample records to the original test user
UPDATE projects
SET owner_id = (
    SELECT id FROM users
    WHERE email = 'test@taskflow.example'
);

UPDATE tasks
SET owner_id = (
    SELECT id FROM users
    WHERE email = 'test@taskflow.example'
);

-- Require every project and task to have an owner
ALTER TABLE projects
ALTER COLUMN owner_id SET NOT NULL;

ALTER TABLE tasks
ALTER COLUMN owner_id SET NOT NULL;

-- Establish foreign key relationships
ALTER TABLE projects
ADD CONSTRAINT fk_projects_owner
FOREIGN KEY (owner_id) REFERENCES users(id);

ALTER TABLE tasks
ADD CONSTRAINT fk_tasks_owner
FOREIGN KEY (owner_id) REFERENCES users(id);

-- Create indexes for efficient ownership queries
CREATE INDEX idx_projects_owner_id
ON projects(owner_id);

CREATE INDEX idx_tasks_owner_id
ON tasks(owner_id);
