CREATE TABLE IF NOT EXISTS statements (
    id VARCHAR(36) PRIMARY KEY,
    file_name VARCHAR(255) NOT NULL,
    uploaded_at DATETIME NOT NULL,
    row_count INT NOT NULL,
    date_from DATE,
    date_to DATE
);

CREATE TABLE IF NOT EXISTS transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    statement_id VARCHAR(36) NOT NULL,
    date DATE NOT NULL,
    particulars TEXT NOT NULL,
    chq_no VARCHAR(50),
    withdrawal DECIMAL(15, 2) DEFAULT 0,
    deposit DECIMAL(15, 2) DEFAULT 0,
    balance DECIMAL(15, 2) DEFAULT 0,
    FOREIGN KEY (statement_id) REFERENCES statements(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS display_names (
    statement_id VARCHAR(36) NOT NULL,
    particular_key TEXT NOT NULL,
    display_name VARCHAR(255) NOT NULL,
    PRIMARY KEY (statement_id, particular_key(255)),
    FOREIGN KEY (statement_id) REFERENCES statements(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS custom_buckets (
    id VARCHAR(36) PRIMARY KEY,
    statement_id VARCHAR(36) NOT NULL,
    name VARCHAR(255) NOT NULL,
    FOREIGN KEY (statement_id) REFERENCES statements(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS bucket_assignments (
    statement_id VARCHAR(36) NOT NULL,
    particular_key TEXT NOT NULL,
    bucket_id VARCHAR(36) NOT NULL,
    PRIMARY KEY (statement_id, particular_key(255)),
    FOREIGN KEY (statement_id) REFERENCES statements(id) ON DELETE CASCADE,
    FOREIGN KEY (bucket_id) REFERENCES custom_buckets(id) ON DELETE CASCADE
);
