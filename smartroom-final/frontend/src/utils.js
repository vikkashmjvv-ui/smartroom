export const inr = (n) =>
  "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export const fdate = (d) =>
  new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

export const CATEGORIES = [
  "Food and Groceries",
  "Electricity Bill",
  "Water Bill",
  "Rent",
  "Internet",
  "Transportation",
  "Cleaning",
  "Other Expenses",
];

export const me = () => JSON.parse(localStorage.getItem("user") || "{}");
