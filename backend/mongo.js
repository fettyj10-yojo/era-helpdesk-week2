require("dotenv").config();
const {MongoClient} = require("mongodb");
const client = new MongoClient(process.env.MONGO_URI);
    let db;
    
async function connectMongo() {
    await client.connect();
    db = client.db("helpdesk_db");
    console.log("Connected to the MongoDB database: helpdesk_db");
}
function getMongo() {
    if (!db) {
        const error = new Error("MongoDB is unavailable");
        error.statusCode = 503;
        throw error;
    }
    return db;
}

module.exports = { connectMongo, getMongo };
