CREATE OR REPLACE PROCEDURE proc_add_category (
    p_cat_id IN NUMBER,
    p_cat_name IN VARCHAR2,
    p_status OUT VARCHAR2
) AS
BEGIN
    INSERT INTO categories (category_id, category_name) VALUES (p_cat_id, p_cat_name);
    p_status := 'SUCCESS';
EXCEPTION
    WHEN OTHERS THEN
        p_status := 'ERROR';
END;
/

CREATE OR REPLACE PROCEDURE proc_process_return (
    p_loan_id IN NUMBER
) AS
    v_book_id NUMBER;
BEGIN
    UPDATE loans SET status = 'RETURNED', return_date = SYSDATE WHERE loan_id = p_loan_id;
    SELECT book_id INTO v_book_id FROM loans WHERE loan_id = p_loan_id;
    UPDATE books SET available_copies = available_copies + 1 WHERE book_id = v_book_id;
END;
/

CREATE OR REPLACE PROCEDURE proc_nest_example (
    p_loan_id IN NUMBER
) AS
BEGIN
    proc_process_return(p_loan_id);
END;
/

CREATE OR REPLACE FUNCTION fn_get_available_copies (
    f_book_id IN NUMBER
) RETURN NUMBER AS
    v_copies NUMBER;
BEGIN
    SELECT available_copies INTO v_copies FROM books WHERE book_id = f_book_id;
    RETURN v_copies;
END;
/

CREATE OR REPLACE FUNCTION fn_calculate_fine (
    f_days_overdue IN NUMBER
) RETURN NUMBER AS
BEGIN
    RETURN f_days_overdue * 10;
END;
/

CREATE OR REPLACE TRIGGER trg_before_book_ins
BEFORE INSERT ON books
FOR EACH ROW
BEGIN
    IF :NEW.available_copies IS NULL THEN
        :NEW.available_copies := :NEW.total_copies;
    END IF;
END;
/

CREATE OR REPLACE TRIGGER trg_after_loan_upd
AFTER UPDATE ON loans
FOR EACH ROW
BEGIN
    IF :NEW.status = 'RETURNED' AND :OLD.status = 'ISSUED' THEN
        DBMS_OUTPUT.PUT_LINE('Loan completed');
    END IF;
END;
/

CREATE OR REPLACE TRIGGER trg_after_member_del
AFTER DELETE ON members
FOR EACH ROW
BEGIN
    DBMS_OUTPUT.PUT_LINE('Member deleted: ' || :OLD.member_id);
END;
/

CREATE OR REPLACE PACKAGE pkg_library AS
    c_library_name CONSTANT VARCHAR2(50) := 'CFD Campus Library';
    PROCEDURE proc_add_author(p_id NUMBER, p_fname VARCHAR2, p_lname VARCHAR2);
    PROCEDURE proc_del_author(p_id NUMBER);
    FUNCTION fn_get_author_name(p_id NUMBER) RETURN VARCHAR2;
END pkg_library;
/

CREATE OR REPLACE PACKAGE BODY pkg_library AS
    PROCEDURE proc_add_author(p_id NUMBER, p_fname VARCHAR2, p_lname VARCHAR2) IS
    BEGIN
        INSERT INTO authors (author_id, first_name, last_name) VALUES (p_id, p_fname, p_lname);
    END;
    PROCEDURE proc_del_author(p_id NUMBER) IS
    BEGIN
        DELETE FROM authors WHERE author_id = p_id;
    END;
    FUNCTION fn_get_author_name(p_id NUMBER) RETURN VARCHAR2 IS
        v_name VARCHAR2(100);
    BEGIN
        SELECT first_name || ' ' || last_name INTO v_name FROM authors WHERE author_id = p_id;
        RETURN v_name;
    END;
END pkg_library;
/