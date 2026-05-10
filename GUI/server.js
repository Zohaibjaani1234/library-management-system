const express = require('express');
const oracledb = require('oracledb');
const path = require('path');

// Tell Oracle to use Thick Mode for 11g support
oracledb.initOracleClient();

const app = express();
// ... rest of your code ...
app.use(express.json());
app.use(express.static(__dirname));

const dbConfig = {
    user: 'library_admin',
    password: 'library123',
    connectString: 'localhost:1521/XE' 
};

app.post('/api/login', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection(dbConfig);
        const result = await connection.execute(
            `SELECT role_id FROM users WHERE username = :u AND password_hash = :p`,
            [req.body.username, req.body.password]
        );
        if (result.rows.length > 0) {
            res.json({ success: true, role: result.rows[0][0] });
        } else {
            res.json({ success: false });
        }
    } catch (err) {
        console.error("DATABASE ERROR:", err);
        res.status(500).json({ error: err.message });
    } finally {
        if (connection) {
            await connection.close();
        }
    }
});

// Get all books (UPDATED WITH CATEGORIES)
app.get('/api/books', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection(dbConfig);
        const result = await connection.execute(`
            SELECT b.book_id, b.title, a.first_name || ' ' || a.last_name AS author_name, 
                   c.category_name, b.isbn, b.available_copies 
            FROM books b 
            LEFT JOIN authors a ON b.author_id = a.author_id
            LEFT JOIN categories c ON b.category_id = c.category_id
            ORDER BY b.book_id
        `);
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
    finally { if (connection) await connection.close(); }
});

app.get('/api/dashboard', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection(dbConfig);
        const totalBooks = await connection.execute(`SELECT SUM(total_copies) FROM books`);
        const activeLoans = await connection.execute(`SELECT COUNT(*) FROM loans WHERE status = 'ISSUED'`);
        const totalMembers = await connection.execute(`SELECT COUNT(*) FROM members`);
        
        res.json({
            books: totalBooks.rows[0][0] || 0,
            loans: activeLoans.rows[0][0] || 0,
            members: totalMembers.rows[0][0] || 0
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    } finally {
        if (connection) {
            await connection.close();
        }
    }
});
app.get('/api/members', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection(dbConfig);
        const result = await connection.execute(`SELECT * FROM members`);
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
    finally { if (connection) await connection.close(); }
});

app.get('/api/loans/:status', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection(dbConfig);
        const result = await connection.execute(
            `SELECT * FROM loans WHERE status = :status`,
            [req.params.status]
        );
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
    finally { if (connection) await connection.close(); }
});
// 3. Add New Book (UPDATED to save author_id and ISBN)
app.post('/api/books', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection(dbConfig);

        // 1. Split the typed name into First and Last name
        const nameParts = req.body.author_name.trim().split(' ');
        const fName = nameParts[0];
        const lName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : 'Unknown';

        // 2. Check if this author already exists in the database
        let authorId;
        const authorCheck = await connection.execute(
            `SELECT author_id FROM authors WHERE LOWER(first_name) = LOWER(:1) AND LOWER(last_name) = LOWER(:2)`,
            [fName, lName]
        );

        if (authorCheck.rows.length > 0) {
            authorId = authorCheck.rows[0][0]; // Use existing Author ID
        } else {
            // 3. Generate a new ID and insert the new Author
            const newIdResult = await connection.execute(`SELECT NVL(MAX(author_id), 0) + 1 FROM authors`);
            authorId = newIdResult.rows[0][0];

            await connection.execute(
                `INSERT INTO authors (author_id, first_name, last_name) VALUES (:1, :2, :3)`,
                [authorId, fName, lName],
                { autoCommit: false } // Wait to commit until book is also added
            );
        }

        // 4. Insert the Book using the existing (or brand new) authorId
       await connection.execute(
            `INSERT INTO books (book_id, title, author_id, category_id, isbn, total_copies, available_copies) 
             VALUES (:1, :2, :3, :4, :5, :6, :6)`,
            [
                parseInt(req.body.id), 
                req.body.title, 
                authorId, 
                parseInt(req.body.category_id), // NEW FIELD
                req.body.isbn, 
                parseInt(req.body.copies)
            ],
            { autoCommit: true }
        );

        res.json({ success: true });
    } catch (err) { 
        console.error("ADD BOOK ERROR:", err);
        res.status(500).json({ error: err.message }); 
    } finally { 
        if (connection) await connection.close(); 
    }
});
// Borrow a book route
app.post('/api/borrow', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection(dbConfig);
        
        // 1. Insert a new loan record (due in 14 days)
        await connection.execute(
            `INSERT INTO loans (loan_id, book_id, member_id, loan_date, due_date, status) 
             VALUES ((SELECT NVL(MAX(loan_id), 0) + 1 FROM loans), :bookId, :memberId, SYSDATE, SYSDATE + 14, 'ISSUED')`,
            [req.body.bookId, req.body.memberId],
            { autoCommit: false } // Wait to commit until the next step is done
        );
        
        // 2. Reduce available copies by 1
        await connection.execute(
            `UPDATE books SET available_copies = available_copies - 1 WHERE book_id = :bookId`,
            [req.body.bookId],
            { autoCommit: true } // Commits both the insert and update together
        );
        
        res.json({ success: true });
    } catch (err) { 
        console.error("BORROW ERROR:", err);
        res.status(500).json({ error: err.message }); 
    } finally { 
        if (connection) await connection.close(); 
    }
});

// 1. Member Login
app.post('/api/member/login', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection(dbConfig);
        const result = await connection.execute(
            `SELECT member_id FROM members WHERE member_id = :id AND LOWER(first_name) = LOWER(:fname) AND LOWER(last_name) = LOWER(:lname)`,
            [req.body.id, req.body.fname, req.body.lname]
        );
        if (result.rows.length > 0) res.json({ success: true, memberId: result.rows[0][0] });
        else res.json({ success: false });
    } catch (err) { res.status(500).json({ error: err.message }); }
    finally { if (connection) await connection.close(); }
});

// 2. Member Registration
app.post('/api/member/register', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection(dbConfig);
        await connection.execute(
            `INSERT INTO members (member_id, first_name, last_name, email, status) VALUES (:id, :fname, :lname, :email, 'ACTIVE')`,
            [req.body.id, req.body.fname, req.body.lname, req.body.email],
            { autoCommit: true }
        );
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
    finally { if (connection) await connection.close(); }
});

// 3. Get Specific Member's Borrowed Books
app.get('/api/member/loans/:id', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection(dbConfig);
        const result = await connection.execute(
            `SELECT l.loan_id, b.title, l.due_date FROM loans l JOIN books b ON l.book_id = b.book_id WHERE l.member_id = :id AND l.status = 'ISSUED'`,
            [req.params.id]
        );
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
    finally { if (connection) await connection.close(); }
});

// 4. Return Book & Calculate Fines
app.post('/api/return', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection(dbConfig);
        
        // Step A: Check if overdue and apply fine
        const loanResult = await connection.execute(`SELECT due_date FROM loans WHERE loan_id = :loan_id`, [req.body.loan_id]);
        const dueDate = loanResult.rows[0][0];
        const now = new Date();
        let fineAmount = 0;
        
        if (now > dueDate) {
            const diffTime = Math.abs(now - dueDate);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            fineAmount = diffDays * 10; // 10 currency fine per overdue day
            
            await connection.execute(
                `INSERT INTO fines (fine_id, loan_id, amount, paid_status) VALUES ((SELECT NVL(MAX(fine_id), 0) + 1 FROM fines), :loan_id, :amount, 'UNPAID')`,
                [req.body.loan_id, fineAmount],
                { autoCommit: false }
            );
        }

        // Step B: Call your custom PL/SQL procedure to update tables
        await connection.execute(
            `BEGIN proc_process_return(:loan_id); END;`,
            [req.body.loan_id],
            { autoCommit: true }
        );
        
        res.json({ success: true, fine: fineAmount });
    } catch (err) { 
        console.error("RETURN ERROR:", err);
        res.status(500).json({ error: err.message }); 
    }
    finally { if (connection) await connection.close(); }
});

// 1. Fetch Authors for the Dropdown (NEW)
app.get('/api/authors', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection(dbConfig);
        const result = await connection.execute(`SELECT author_id, first_name || ' ' || last_name AS author_name FROM authors`);
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
    finally { if (connection) await connection.close(); }
});

// Get a specific member's unpaid fines
app.get('/api/member/fines/:id', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection(dbConfig);
        // Joins fines, loans, and books to get the exact book title they were late on
        const result = await connection.execute(
            `SELECT f.fine_id, b.title, f.amount, f.paid_status 
             FROM fines f 
             JOIN loans l ON f.loan_id = l.loan_id 
             JOIN books b ON l.book_id = b.book_id 
             WHERE l.member_id = :id AND f.paid_status = 'UNPAID'`,
            [req.params.id]
        );
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
    finally { if (connection) await connection.close(); }
});

// Process a fine payment
app.post('/api/pay-fine', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection(dbConfig);
        await connection.execute(
            `UPDATE fines SET paid_status = 'PAID' WHERE fine_id = :fine_id`,
            [req.body.fine_id],
            { autoCommit: true }
        );
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
    finally { if (connection) await connection.close(); }
});

// DELETE A BOOK
app.delete('/api/books/:id', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection(dbConfig);
        await connection.execute(
            `DELETE FROM books WHERE book_id = :id`,
            [req.params.id],
            { autoCommit: true }
        );
        res.json({ success: true });
    } catch (err) { 
        res.status(500).json({ error: err.message }); 
    } finally { 
        if (connection) await connection.close(); 
    }
});

// DELETE A MEMBER
app.delete('/api/members/:id', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection(dbConfig);
        await connection.execute(
            `DELETE FROM members WHERE member_id = :id`,
            [req.params.id],
            { autoCommit: true }
        );
        res.json({ success: true });
    } catch (err) { 
        res.status(500).json({ error: err.message }); 
    } finally { 
        if (connection) await connection.close(); 
    }
});

// Get all categories for the dropdown
app.get('/api/categories', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection(dbConfig);
        const result = await connection.execute(`SELECT category_id, category_name FROM categories`);
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
    finally { if (connection) await connection.close(); }
});

// Create a new reservation
app.post('/api/reserve', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection(dbConfig);
        // Generate new Reservation ID
        const resIdResult = await connection.execute(`SELECT res_seq.NEXTVAL FROM dual`);
        const resId = resIdResult.rows[0][0];

        await connection.execute(
            `INSERT INTO reservations (res_id, book_id, member_id) VALUES (:1, :2, :3)`,
            [resId, req.body.bookId, req.body.memberId],
            { autoCommit: true }
        );
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
    finally { if (connection) await connection.close(); }
});

// UPDATE BOOK COPIES (ADD STOCK)
app.put('/api/books/:id/add-copies', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection(dbConfig);
        const addedCopies = parseInt(req.body.copies);
        const bookId = parseInt(req.params.id);

        // 🚀 FIX: Using "Named Binds" (:copies and :id) instead of numbers 
        // ensures Oracle maps the data perfectly every time.
        await connection.execute(
            `UPDATE books 
             SET total_copies = total_copies + :copies, 
                 available_copies = available_copies + :copies 
             WHERE book_id = :id`,
            { 
                copies: addedCopies, 
                id: bookId 
            },
            { autoCommit: true }
        );
        res.json({ success: true });
    } catch (err) { 
        // 🚀 FIX: Added a console.log so if it fails again, 
        // you can see the EXACT Oracle error in your terminal!
        console.error("🚨 ORACLE ERROR:", err.message); 
        res.status(500).json({ error: err.message }); 
    } finally { 
        if (connection) await connection.close(); 
    }
});
app.listen(3000, () => {
    console.log('Server running on port 3000');
});