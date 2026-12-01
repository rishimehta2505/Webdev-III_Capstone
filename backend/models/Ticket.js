const mongoose = require("mongoose");

const ticketSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, required: true, trim: true, maxlength: 5000 },
  category: { type: String, enum: ["Technical", "Billing", "Account", "General"], default: "General" },
  priority: { type: String, enum: ["Low", "Medium", "High", "Urgent"], default: "Medium" },
  status: { type: String, enum: ["Open", "In Progress", "Resolved", "Closed"], default: "Open" },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  assignedAgent: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
  resolvedAt: { type: Date, default: null }
}, { timestamps: true });

ticketSchema.index({ status: 1, priority: 1, createdAt: -1 });
module.exports = mongoose.model("Ticket", ticketSchema);
