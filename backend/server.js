const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB Connection
mongoose.connect("mongodb://127.0.0.1:27017/gracechurch", {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log("✅ MongoDB connected"))
.catch(err => console.error("❌ MongoDB connection error:", err));

// Schemas
const Chat = mongoose.model("Chat", new mongoose.Schema({
  text: { type: String, required: true },
  date: { type: Date, default: Date.now }
}));

const Contact = mongoose.model("Contact", new mongoose.Schema({
  name: String,
  role: String,
  phone: String,
  date: { type: Date, default: Date.now }
}));

const Event = mongoose.model("Event", new mongoose.Schema({
  name: String,
  datetime: String,
  location: String
}));

const Offering = mongoose.model("Offering", new mongoose.Schema({
  name: String,
  category: String,
  amount: Number,
  date: { type: Date, default: Date.now }
}));

const Member = mongoose.model("Member", new mongoose.Schema({
  name: String,
  birthday: String,
  phone: String
}));

const Query = mongoose.model("Query", new mongoose.Schema({
  name: String,
  email: String,
  message: String,
  date: { type: Date, default: Date.now }
}));

// ✅ Root Route (Fixes "Cannot GET /")
app.get("/", (req, res) => {
  res.send("🚀 GraceChurch API is running.");
});

// Routes

// Chats
app.get("/api/chats", async (_, res) => res.json(await Chat.find().sort({ date: 1 })));
app.post("/api/chats", async (req, res) => res.json(await new Chat(req.body).save()));

// Contacts
app.get("/api/contacts", async (_, res) => res.json(await Contact.find().sort({ date: -1 })));
app.post("/api/contacts", async (req, res) => res.json(await new Contact(req.body).save()));
app.delete("/api/contacts/:id", async (req, res) => res.json(await Contact.findByIdAndDelete(req.params.id)));

// Events
app.get("/api/events", async (_, res) => res.json(await Event.find().sort({ datetime: 1 })));
app.post("/api/events", async (req, res) => res.json(await new Event(req.body).save()));
app.delete("/api/events/:id", async (req, res) => res.json(await Event.findByIdAndDelete(req.params.id)));
app.post("/api/events/clear-past", async (_, res) => {
  const now = new Date().toISOString();
  await Event.deleteMany({ datetime: { $lt: now } });
  res.json({ message: "Past events cleared" });
});

// Offerings
app.get("/api/offerings", async (_, res) => res.json(await Offering.find().sort({ date: -1 })));
app.post("/api/offerings", async (req, res) => res.json(await new Offering(req.body).save()));
app.delete("/api/offerings/:id", async (req, res) => res.json(await Offering.findByIdAndDelete(req.params.id)));
app.post("/api/offerings/clear", async (_, res) => {
  await Offering.deleteMany({});
  res.json({ message: "All offerings cleared" });
});

// Members
app.get("/api/members", async (_, res) => res.json(await Member.find().sort({ name: 1 })));
app.post("/api/members", async (req, res) => res.json(await new Member(req.body).save()));

// Queries
app.get("/api/queries", async (_, res) => res.json(await Query.find().sort({ date: -1 })));
app.post("/api/queries", async (req, res) => res.json(await new Query(req.body).save()));
app.post("/api/queries/clear", async (_, res) => {
  await Query.deleteMany({});
  res.json({ message: "All queries cleared" });
});

// Server Start
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server started on port ${PORT}`);
});
