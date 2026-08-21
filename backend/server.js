require ("dotenv").config();
const express = require("express");
const cors = require("cors");
const db = require("./db");
const { connectMongo, getMongo} = require("./mongo");

const app = express();
const PORT = 3000;
app.use(cors());
app.use(express.json());

//root route
app.get("/", (req, res) => {
  res.json({ message: "ERA Tech Solutions HelpDesk API is Running"});
});

//MySql Routes----------------------------------------


// get /departments
app.get("/departments", (req, res) => {
  const sql = "SELECT * FROM departments";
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
  const sql = "SELECT * FROM tickets";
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
  const sql = "SELECT * FROM tickets WHERE status = 'open'";
  db.query(sql, (err, results) => {
    if (err) {
      console.error("Error fetching open tickets:", err);
      res.status(500).json({ error: "Internal Server Error" });
      return;
    }
    res.json(results);
  });
});

// Get /tickets/:id - returns a specific ticket by ID
app.get("/tickets/:id", (req, res) => {
  const ticketId = req.params.id;
  const sql = "SELECT * FROM tickets WHERE id = ?";
  db.query(sql, [ticketId], (err, results) => {
    if (err) {
      console.error("Error fetching ticket:", err);
      res.status(500).json({ error: "Internal Server Error" });
      return;
    }
    if (results.length === 0) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }
    res.json(results[0]);
  });
});

//MONGO DB ROUTES----------------------------------------

//get/ticket-notes - returns all notes for tickets from mongo db

app.get("/ticket-notes", async (req, res) => {
    try {
        const mongoDB = getMongo();
        const notes = await mongoDB.collection("ticket_notes").find({}).toArray();
        res.json(notes);
    } catch (error) {
        console.error("Error fetching ticket notes:", error);
        res.status(500).json({ error: "Internal Server Error" });  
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
        res.status(500).json({ error: "Internal Server Error" });
    }
});

//get /activity-logs - returns all activity logs for tickets from mongo db
app.get("/activity-logs", async (req, res) => {
    try {
        const mongoDB = getMongo();
        const logs = await mongoDB.collection("activity_logs").find({}).sort({ timestamp: -1 }).toArray();
        res.json(logs);
    } catch (error) {
        console.error("Error fetching activity logs:", error);
        res.status(500).json({ error: "Internal Server Error" });
    }
});

// started the server and connected to the databases 
async function startServer() {
    await connectMongo();
    app.listen(PORT, () => {
        console.log(`Server is running on port HTTP://localhost:${PORT}`);
    });
}


startServer();