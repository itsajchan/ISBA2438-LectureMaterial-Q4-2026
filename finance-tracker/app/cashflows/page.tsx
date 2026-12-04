import type { Metadata } from "next";
import CashFlowManager from "../_components/CashFlowManager";

export const metadata: Metadata = {
  title: "Cash Flows — Finance Tracker",
  description: "Track expenses, bills, and inbound cash.",
};

export default function CashFlowsPage() {
  return <CashFlowManager />;
}
