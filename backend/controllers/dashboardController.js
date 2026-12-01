const Ticket = require("../models/Ticket");
const User = require("../models/User");

exports.stats = async (req, res, next) => {
  try {
    const match = req.user.role === "customer" ? { customer: req.user._id } :
      req.user.role === "agent" ? { $or: [{ assignedAgent: req.user._id }, { assignedAgent: null }] } : {};
    const [total, open, inProgress, resolved, agents] = await Promise.all([
      Ticket.countDocuments(match),
      Ticket.countDocuments({ ...match, status: "Open" }),
      Ticket.countDocuments({ ...match, status: "In Progress" }),
      Ticket.countDocuments({ ...match, status: "Resolved" }),
      req.user.role === "admin" ? User.countDocuments({ role: "agent" }) : Promise.resolve(0)
    ]);
    res.json({ total, open, inProgress, resolved, agents });
  } catch (err) { next(err); }
};
