SELECT title, published_year FROM books WHERE category_id = 1;
SELECT first_name, last_name, email FROM members WHERE status = 'ACTIVE';
SELECT * FROM loans WHERE return_date IS NULL;
SELECT username FROM users WHERE role_id = 1;
SELECT amount, paid_status FROM fines WHERE amount > 0;

SELECT COUNT(book_id) AS total_books FROM books;
SELECT category_id, SUM(total_copies) FROM books GROUP BY category_id;
SELECT member_id, AVG(amount) FROM fines GROUP BY member_id;

SELECT title FROM books WHERE author_id IN (SELECT author_id FROM authors WHERE last_name = 'Orwell');
SELECT first_name FROM members m WHERE EXISTS (SELECT 1 FROM loans l WHERE l.member_id = m.member_id AND status = 'OVERDUE');
SELECT (SELECT category_name FROM categories WHERE category_id = b.category_id) AS cat_name, title FROM books b;

SELECT b.title, a.last_name FROM books b INNER JOIN authors a ON b.author_id = a.author_id;
SELECT m.first_name, l.loan_date FROM members m LEFT OUTER JOIN loans l ON m.member_id = l.member_id;
SELECT b.title, m.first_name, l.due_date FROM loans l JOIN books b ON l.book_id = b.book_id JOIN members m ON l.member_id = m.member_id;

UPDATE books SET available_copies = available_copies - 1 WHERE book_id = 1;
UPDATE members SET status = 'INACTIVE' WHERE member_id = 2;
DELETE FROM fines WHERE paid_status = 'PAID';
DELETE FROM loans WHERE status = 'RETURNED';

GRANT SELECT ON books TO PUBLIC;
REVOKE SELECT ON books FROM PUBLIC;