INSERT INTO roles (role_id, role_name) VALUES (1, 'Admin');
INSERT INTO roles (role_id, role_name) VALUES (2, 'Librarian');

INSERT INTO users (user_id, username, password_hash, role_id) VALUES (1, 'admin_user', 'admin123', 1);
INSERT INTO users (user_id, username, password_hash, role_id) VALUES (2, 'lib_user', 'lib123', 2);

INSERT INTO categories (category_id, category_name) VALUES (1, 'Fiction');
INSERT INTO categories (category_id, category_name) VALUES (2, 'Science');
INSERT INTO categories (category_id, category_name) VALUES (3, 'History');

INSERT INTO authors (author_id, first_name, last_name) VALUES (1, 'George', 'Orwell');
INSERT INTO authors (author_id, first_name, last_name) VALUES (2, 'Stephen', 'Hawking');

INSERT INTO books (book_id, title, isbn, published_year, category_id, author_id, total_copies, available_copies) VALUES (1, '1984', '9780451524935', 1949, 1, 1, 5, 4);
INSERT INTO books (book_id, title, isbn, published_year, category_id, author_id, total_copies, available_copies) VALUES (2, 'A Brief History of Time', '9780553380163', 1988, 2, 2, 3, 3);

INSERT INTO members (member_id, first_name, last_name, email, phone, status) VALUES (1, 'Ali', 'Khan', 'ali@example.com', '03001234567', 'ACTIVE');
INSERT INTO members (member_id, first_name, last_name, email, phone, status) VALUES (2, 'Sara', 'Ahmed', 'sara@example.com', '03009876543', 'ACTIVE');

INSERT INTO loans (loan_id, book_id, member_id, loan_date, due_date, status) VALUES (1, 1, 1, SYSDATE - 5, SYSDATE + 9, 'ISSUED');

INSERT INTO fines (fine_id, loan_id, amount, paid_status) VALUES (1, 1, 50, 'UNPAID');

COMMIT;