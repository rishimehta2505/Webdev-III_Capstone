const Ticket = require("../models/Ticket");
const Reply = require("../models/Reply");
const User = require("../models/User");

function canView(ticket, user) {
  return user.role === "admin" ||
    (user.role === "customer" && ticket.customer.toString() === user._id.toString()) ||
    (user.role === "agent" && (!ticket.assignedAgent || ticket.assignedAgent.toString() === user._id.toString()));
}

exports.listTickets = async (req, res, next) => {
  try {
    let filter = {};
    if (req.user.role === "customer") filter.customer = req.user._id;
    if (req.user.role === "agent") filter.$or = [{ assignedAgent: req.user._id }, { assignedAgent: null }];
    const tickets = await Ticket.find(filter)
      .populate("customer", "name email").populate("assignedAgent", "name email")
      .sort({ updatedAt: -1 });
    res.json({ tickets });
  } catch (err) { next(err); }
};

exports.createTicket = async (req, res, next) => {
  try {
    const { title, description, category, priority } = req.body;
    if (!title || !description) return res.status(400).json({ message: "Title and description are required" });
    const ticket = await Ticket.create({ title, description, category, priority, customer: req.user._id });
    await ticket.populate("customer", "name email");
    res.status(201).json({ ticket });
  } catch (err) { next(err); }
};

exports.getTicket = async (req, res, next) => {
  try {
    const ticket = await Ticket.findById(req.params.id)
      .populate("customer", "name email").populate("assignedAgent", "name email");
    if (!ticket) return res.status(404).json({ message: "Ticket not found" });
    if (!canView(ticket, req.user)) return res.status(403).json({ message: "You cannot view this ticket" });
    const replies = await Reply.find({ ticket: ticket._id }).populate("sender", "name role").sort({ createdAt: 1 });
    res.json({ ticket, replies });
  } catch (err) { next(err); }
};

exports.addReply = async (req, res, next) => {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: "Ticket not found" });
    if (!canView(ticket, req.user)) return res.status(403).json({ message: "You cannot reply to this ticket" });
    const message = (req.body.message || "").trim();
    if (!message) return res.status(400).json({ message: "Message cannot be empty" });
    const reply = await Reply.create({ ticket: ticket._id, sender: req.user._id, message });
    if (ticket.status === "Resolved" || ticket.status === "Closed") ticket.status = "In Progress";
    await ticket.save();
    await reply.populate("sender", "name role");
    const io = req.app.get("io");
    if (io) io.to(`ticket:${ticket._id}`).emit("new-reply", reply);
    res.status(201).json({ reply });
  } catch (err) { next(err); }
};

exports.updateStatus = async (req, res, next) => {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: "Ticket not found" });
    if (req.user.role === "customer" || !canView(ticket, req.user)) return res.status(403).json({ message: "Not permitted" });
    const allowed = ["Open", "In Progress", "Resolved", "Closed"];
    if (!allowed.includes(req.body.status)) return res.status(400).json({ message: "Invalid status" });
    ticket.status = req.body.status;
    ticket.resolvedAt = req.body.status === "Resolved" ? new Date() : null;
    await ticket.save();
    res.json({ ticket });
  } catch (err) { next(err); }
};

exports.assignTicket = async (req, res, next) => {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: "Ticket not found" });
    const agent = await User.findOne({ _id: req.body.agentId, role: "agent" });
    if (!agent) return res.status(400).json({ message: "Select a valid agent account" });
    ticket.assignedAgent = agent._id;
    await ticket.save();
    await ticket.populate("assignedAgent", "name email");
    res.json({ ticket });
  } catch (err) { next(err); }
};
