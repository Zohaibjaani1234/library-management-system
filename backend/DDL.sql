CREATE TABLE roles (
    role_id NUMBER PRIMARY KEY,
    role_name VARCHAR2(50) UNIQUE NOT NULL
);

CREATE TABLE users (
    user_id NUMBER PRIMARY KEY,
    username VARCHAR2(50) UNIQUE NOT NULL,
    password_hash VARCHAR2(100) NOT NULL,
    role_id NUMBER REFERENCES roles(role_id) ON DELETE SET NULL,
    created_at DATE DEFAULT SYSDATE
);

CREATE TABLE categories (
    category_id NUMBER PRIMARY KEY,
    category_name VARCHAR2(100) UNIQUE NOT NULL
);

CREATE TABLE authors (
    author_id NUMBER PRIMARY KEY,
    first_name VARCHAR2(50) NOT NULL,
    last_name VARCHAR2(50) NOT NULL
);

CREATE TABLE books (
    book_id NUMBER PRIMARY KEY,
    title VARCHAR2(200) NOT NULL,
    isbn VARCHAR2(20) UNIQUE,
    published_year NUMBER CHECK (published_year > 1000 AND published_year < 2100),
    category_id NUMBER REFERENCES categories(category_id),
    author_id NUMBER REFERENCES authors(author_id),
    total_copies NUMBER CHECK (total_copies >= 0),
    available_copies NUMBER CHECK (available_copies >= 0)
);

CREATE TABLE members (
    member_id NUMBER PRIMARY KEY,
    first_name VARCHAR2(50) NOT NULL,
    last_name VARCHAR2(50) NOT NULL,
    email VARCHAR2(100) UNIQUE NOT NULL,
    phone VARCHAR2(15) UNIQUE,
    join_date DATE DEFAULT SYSDATE,
    status VARCHAR2(10) CHECK (status IN ('ACTIVE', 'INACTIVE'))
);

CREATE TABLE loans (
    loan_id NUMBER PRIMARY KEY,
    book_id NUMBER REFERENCES books(book_id) ON DELETE CASCADE,
    member_id NUMBER REFERENCES members(member_id) ON DELETE CASCADE,
    loan_date DATE DEFAULT SYSDATE,
    due_date DATE NOT NULL,
    return_date DATE,
    status VARCHAR2(15) CHECK (status IN ('ISSUED', 'RETURNED', 'OVERDUE'))
);

CREATE TABLE fines (
    fine_id NUMBER PRIMARY KEY,
    loan_id NUMBER REFERENCES loans(loan_id) ON DELETE CASCADE,
    amount NUMBER CHECK (amount >= 0),
    fine_date DATE DEFAULT SYSDATE,
    paid_status VARCHAR2(10) CHECK (paid_status IN ('PAID', 'UNPAID'))
);

CREATE INDEX idx_book_title ON books(title);
CREATE INDEX idx_member_lastname ON members(last_name);

CREATE VIEW vw_available_books AS
SELECT b.title, a.first_name, a.last_name, c.category_name, b.available_copies
FROM books b
JOIN authors a ON b.author_id = a.author_id
JOIN categories c ON b.category_id = c.category_id
WHERE b.available_copies > 0;

CREATE VIEW vw_active_loans AS
SELECT m.first_name, m.last_name, b.title, l.due_date
FROM loans l
JOIN members m ON l.member_id = m.member_id
JOIN books b ON l.book_id = b.book_id
WHERE l.status = 'ISSUED';