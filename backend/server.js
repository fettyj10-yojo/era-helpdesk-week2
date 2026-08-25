require ("dotenv").config();
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const db = require("./db");
const { connectMongo, getMongo} = require("./mongo");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim())
  : true;

app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

//root route
app.get("/", (req, res) => {
  res.json({ message: "ERA Tech Solutions HelpDesk API is Running"});
});

//MySql Routes----------------------------------------


// get /departments
app.get("/departments", (req, res) => {
  const sql = "SELECT id, NAME AS name, created_at FROM departments";
  db.query(sql, (err, results) => {
    if (err) {
      console.error("Error fetching departments:", err);
      res.status(500).json({ error: "Internal Server Error" });
      return;
    }  
    res.json(results);
    });
});

//get /users-returns all users (password excluded)
app.get("/users", (req, res) => {
  const sql = "SELECT id, first_name, last_name, department_id, email, role FROM users";
  db.query(sql, (err, results) => {
    if (err) {
      console.error("Error fetching users:", err);
      res.status(500).json({ error: "Internal Server Error" });
      return;
    }
    res.json(results);
  });
});

//get /tickets-returns all tickets
app.get("/tickets", (req, res) => {
  const sql = "SELECT id, title, description, LOWER(priority) AS priority, LOWER(status) AS status, submitted_by, assigned_to, department_id, created_at, updated_at FROM tickets";
  db.query(sql, (err, results) => {
    if (err) {
      console.error("Error fetching tickets:", err);
      res.status(500).json({ error: "Internal Server Error" });
      return;
    }
    res.json(results);
  });
});


//get /tickets/open-returns all open tickets
app.get("/tickets/open", (req, res) => {
  const sql = "SELECT id, title, description, LOWER(priority) AS priority, LOWER(status) AS status, submitted_by, assigned_to, department_id, created_at, updated_at FROM tickets WHERE LOWER(status) = 'open'";
  db.query(sql, (err, results) => {
    if (err) {
      console.error("Error fetching open tickets:", err);
      res.status(500).json({ error: "Internal Server Error" });
      return;
    }
    res.json(results);
  });
});

// GET /tickets/details — returns all tickets with joined user and department names
app.get("/tickets/details", (req, res) => {
    const sql = "SELECT t.id AS ticket_id, t.title, t.description, LOWER(t.priority) AS priority, LOWER(t.status) AS status, t.created_at, CONCAT(u1.first_name, ' ', u1.last_name) AS submitted_by, CONCAT(u2.first_name, ' ',u2.last_name) AS assigned_to, d.name AS department FROM tickets t JOIN users u1 ON t.submitted_by = u1.id LEFT JOIN users u2 ON t.assigned_to = u2.id JOIN departments d ON t.department_id = d.id ORDER BY t.created_at DESC";
    db.query(sql, (error, results) => {
        if(error){
            console.error("error getting ticket details:", error);
            return res.status(500).json({error:"failed to get ticket details"});
        }
        res.json(results);
    });
});

// GET /tickets/:id/details-returns one ticket with joined names
app.get('/tickets/:id/details', (req, res) => {
    const ticketId = req.params.id;
    const sql = "SELECT t.id AS ticket_id, t.title, t.description, LOWER(t.priority) AS priority, LOWER(t.status) AS status, t.created_at, CONCAT(u1.first_name, ' ', u1.last_name) AS submitted_by, CONCAT(u2.first_name, ' ', u2.last_name) AS assigned_to, d.name AS department FROM tickets t JOIN users u1 ON t.submitted_by = u1.id LEFT JOIN users u2 ON t.assigned_to = u2.id JOIN departments d ON t.department_id = d.id WHERE t.id = ?";
    db.query(sql, [ticketId], (error, results) => {
        if (error){
            console.error("error getting ticket details:",error);
            return res.status(500).json({error:"Failed to get ticket details"});
        }
        if (results.length === 0){
            return res.status(404).json({error:"Ticket not found"});
        }
        res.json(results[0]);
    });
});

// GET /tickets/:id — returns a single ticket by ID
app.get("/tickets/:id", (req, res) => {
    const ticketId = req.params.id;
    const sql = "SELECT id, title, description, LOWER(priority) AS priority, LOWER(status) AS status, submitted_by, assigned_to, department_id, created_at, updated_at FROM tickets WHERE id = ?";
    db.query(sql, [ticketId], (error, results) => {
        if(error){
            console.error("error getting open ticket:", error);
            return res.status(500).json({error: "Failed to get open ticket"});
        }
        if(results.length === 0){
            return res.status(404).json({error: "ticket not found"});
        }
        res.json(results[0]);
    });
});


// POST /tickets - creates a new support ticket
app.post("/tickets", (req, res) => {
  const {
    title,
    description,
    priority = "medium",
    status = "open",
    submitted_by,
    department_id,
  } = req.body;

  if (!title?.trim() || !description?.trim() || !submitted_by || !department_id) {
    return res.status(400).json({
      error: "Title, description, submitted_by, and department_id are required",
    });
  }

  const normalizedPriority = String(priority).toLowerCase();
  const normalizedStatus = String(status).toLowerCase();
  const validPriorities = ["low", "medium", "high", "critical"];
  const validStatuses = ["open", "in_progress", "resolved", "closed"];

  if (!validPriorities.includes(normalizedPriority)) {
    return res.status(400).json({ error: "Invalid priority" });
  }

  if (!validStatuses.includes(normalizedStatus)) {
    return res.status(400).json({ error: "Invalid status" });
  }

  const submittedBy = Number(submitted_by);
  const departmentId = Number(department_id);

  if (!Number.isInteger(submittedBy) || !Number.isInteger(departmentId)) {
    return res.status(400).json({
      error: "submitted_by and department_id must be integer IDs",
    });
  }

  const sql = `
    INSERT INTO tickets
      (title, description, priority, status, submitted_by, department_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `;

  db.query(
    sql,
    [title.trim(), description.trim(), normalizedPriority, normalizedStatus, submittedBy, departmentId],
    (err, results) => {
      if (err) {
        console.error("Error creating ticket:", err);

        if (err.code === "ER_NO_REFERENCED_ROW_2") {
          return res.status(400).json({
            error: "The submitted_by user or department does not exist",
          });
        }

        return res.status(500).json({ error: "Internal Server Error" });
      }

      res.status(201).json({
        message: "Ticket created successfully",
        ticketId: results.insertId,
      });
    }
  );
});

// Post /ticket_notes/:id/notes - adds a note to a specific ticket
app.post("/tickets/:id/notes", async (req, res) => {
  const {ticket_id, note, added_by} = req.body;

  if (!ticket_id || !note || !added_by) {
    return res.status(400).json({ error: "ticket_id, note, and added_by are required" });
  }
    const mongoDB = getMongo();
    try {
        const result = await mongoDB.collection("ticket_notes").insertOne({
            ticket_id: ticket_id,
            note: note,
            added_by: added_by,
            created_at: new Date()
        });
        res.status(201).json({ message: "Note added successfully", noteId: result.insertId });
    } catch (error) {
        console.error("Error adding note:", error);
        res.status(error.statusCode || 500).json({ error: error.message || "Internal Server Error" });
    }
});
// POST /users - creates a new user

app.post("/users", async (req, res) => {
  const { first_name, last_name, department_id, email, password, role } = req.body;
  
  //Check required fields
  if (!first_name || !last_name || !email || !password) {
    return res.status(400).json({ error: "Missing required fields First, Last, Email, and password are required" });
  }
  
  // Password Rule No 1: Minimum 8 characters
    if (password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters long" });
    }
    
//Password rule no 2: Must cointain at least 1 special character

const specialCharRegex = /[!@#$%]/;
if (!specialCharRegex.test(password)) {
  return res.status(400).json({ error: "Password must contain at least one special character: ! @ # $ %" });
}
  
  const sql = "INSERT INTO users (first_name, last_name, department_id, email, password, role) VALUES (?, ?, ?, ?, ?, ?)";  
  const userRole = role || "employee"; // Default role is "employee" if not provided
  const deptId = department_id || null; // Default department_id is null if not provided

  const passwordHash = await bcrypt.hash(password, 12);

  db.query(sql, [first_name, last_name, deptId, email, passwordHash, userRole], (err, results) => {
    if (err) {
      console.error("Error creating user:", err);
      res.status(500).json({ error: "Internal Server Error" });
      return;
    }
    res.status(201).json({ message: "User created successfully", userId: results.insertId });
  });
});

//MONGO DB ROUTES----------------------------------------

// POST /ticket-notes - creates a note for a ticket in MongoDB
app.post("/ticket-notes", async (req, res) => {
    try {
        const { ticket_id, note, added_by } = req.body;
        const ticketId = Number(ticket_id);

        if (!Number.isInteger(ticketId) || ticketId <= 0) {
            return res.status(400).json({
                error: "ticket_id must be a positive integer"
            });
        }

        if (typeof note !== "string" || !note.trim()) {
            return res.status(400).json({ error: "Note is required" });
        }

        if (typeof added_by !== "string" || !added_by.trim()) {
            return res.status(400).json({ error: "added_by is required" });
        }

        const ticketNote = {
            ticket_id: ticketId,
            note: note.trim(),
            added_by: added_by.trim(),
            created_at: new Date()
        };

        const mongoDB = getMongo();
        const result = await mongoDB.collection("ticket_notes").insertOne(ticketNote);

        res.status(201).json({
            message: "Ticket note added successfully",
            noteId: result.insertedId,
            note: ticketNote
        });
    } catch (error) {
        console.error("Error creating ticket note:", error);
        res.status(error.statusCode || 500).json({ error: error.message || "Internal Server Error" });
    }
});

//post /login - authenticates a user and returns a token
app.post("/login", async (req, res) => {
    const { email, password } = req.body;

    //validate required fields
    if (!email || !password) {
        return res.status(400).json({ error: "Email and password are required" });
    }
    //look up user by email
    const sql = "SELECT * FROM users WHERE email = ?";
    db.query(sql, [email], async (err, results) => {
        if (err) {
            console.error("Error looking up user:", err);
            return res.status(500).json({ error: "Internal Server Error" });
        }
        if (results.length === 0) {
            return res.status(401).json({ error: "Invalid email or password" });
        }
        const user = results[0];
        const passwordIsHashed = /^\$2[aby]\$/.test(user.password);
        const passwordMatches = passwordIsHashed
          ? await bcrypt.compare(password, user.password)
          : password === user.password;

        if (!passwordMatches) {
            return res.status(401).json({ error: "Invalid email or password" });
        }

        // Upgrade legacy plaintext passwords after a successful login.
        if (!passwordIsHashed) {
            const passwordHash = await bcrypt.hash(password, 12);
            db.query("UPDATE users SET password = ? WHERE id = ?", [passwordHash, user.id], (updateError) => {
                if (updateError) console.error("Failed to upgrade password hash:", updateError);
            });
        }
        try{
            const mongoDB = getMongo();
            await mongoDB.collection("activity_logs").insertOne({
                ticket_id: null,
                user_id: user.id,
                action: "user_login",
                details: `${user.first_name} ${user.last_name} logged in as a ${user.role}`,
                timestamp: new Date()
            });
        } catch (mongoError) {
            console.error("failed to log login activity:", mongoError);
        }
        //return user info including role
        return res.status(200).json({
                 message: "Login successful",
                user_id: user.id,
                email: user.email,
                first_name: user.first_name,
                last_name: user.last_name,
                role: user.role
        });
    });
});

//get/ticket-notes - returns all notes for tickets from mongo db

app.get("/ticket-notes", async (req, res) => {
    try {
        const mongoDB = getMongo();
        const notes = await mongoDB.collection("ticket_notes").find({}).toArray();
        res.json(notes);
    } catch (error) {
        console.error("Error fetching ticket notes:", error);
        res.status(error.statusCode || 500).json({ error: error.message || "Internal Server Error" });
    }
});

// get/ticket-notes/:ticketId - returns all notes for a specific ticket from mongo db
app.get("/ticket-notes/:ticketId", async (req, res) => {
    try {
        const ticketId = parseInt(req.params.ticketId);
        const mongoDB = getMongo();
        const notes = await mongoDB.collection("ticket_notes").find({ ticket_id: ticketId }).toArray();
        res.json(notes);
    } catch (error) {
        console.error("Error fetching ticket notes:", error);
        res.status(error.statusCode || 500).json({ error: error.message || "Internal Server Error" });
    }
});

//get /activity-logs - returns all activity logs for tickets from mongo db
app.post("/activity-logs", async (req, res) => {
    try {
        const { ticket_id, user_id, action, details } = req.body;
        const ticketId = Number(ticket_id);
        const userId = Number(user_id);

        if (!Number.isInteger(ticketId) || ticketId <= 0) {
            return res.status(400).json({
                error: "ticket_id must be a positive integer"
            });
        }

        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({
                error: "user_id must be a positive integer"
            });
        }

        if (typeof action !== "string" || !action.trim()) {
            return res.status(400).json({ error: "Action is required" });
        }

        if (details !== undefined && typeof details !== "string") {
            return res.status(400).json({ error: "Details must be a string" });
        }

        const activityLog = {
            ticket_id: ticketId,
            user_id: userId,
            action: action.trim(),
            details: details?.trim() || "",
            timestamp: new Date()
        };

        const mongoDB = getMongo();
        const result = await mongoDB.collection("activity_logs").insertOne(activityLog);

        res.status(201).json({
            message: "Activity log created successfully",
            logId: result.insertedId,
            activityLog
        });
    } catch (error) {
        console.error("Error creating activity log:", error);
        res.status(error.statusCode || 500).json({ error: error.message || "Internal Server Error" });
    }
});

app.get("/activity-logs", async (req, res) => {
    try {
        const mongoDB = getMongo();
        const logs = await mongoDB.collection("activity_logs").find({}).sort({ timestamp: -1 }).toArray();
        res.json(logs);
    } catch (error) {
        console.error("Error fetching activity logs:", error);
        res.status(error.statusCode || 500).json({ error: error.message || "Internal Server Error" });
    }
});

// Return a clear response when a request contains malformed JSON.
app.use((error, req, res, next) => {
    if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
        return res.status(400).json({
            error: "Invalid JSON body. Send a raw JSON object without wrapping it in quotes or escaping its double quotes."
        });
    }

    next(error);
});

// started the server and connected to the databases 
async function startServer() {
    try {
        await connectMongo();
    } catch (error) {
        console.error("MongoDB connection failed; Mongo-backed endpoints will be unavailable:", error.message);
    }
    app.listen(PORT, () => {
        console.log(`Server is running on port HTTP://localhost:${PORT}`);
    });
}


startServer();
