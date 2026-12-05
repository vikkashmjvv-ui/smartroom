const toP = (n) => Math.round(Number(n) * 100);
const toR = (p) => p / 100;
const bad = (message, status = 400) => Object.assign(new Error(message), { status });

// items: [{ user, value }]  value = exact amount or percentage
function computeShares({ amount, splitType, items }) {
  const total = toP(amount);
  if (!(total > 0)) throw bad("Amount must be greater than 0");
  if (!items || !items.length) throw bad("Select at least one member to split with");
  const ids = items.map((i) => String(i.user));
  if (new Set(ids).size !== ids.length) throw bad("A member is selected twice");

  let parts;
  if (splitType === "equal") {
    const n = items.length;
    const base = Math.floor(total / n);
    let rem = total - base * n;
    parts = items.map(() => {
      const extra = rem > 0 ? 1 : 0;
      rem -= extra;
      return base + extra;
    });
  } else if (splitType === "exact") {
    parts = items.map((i) => toP(i.value));
    if (parts.some((p) => Number.isNaN(p) || p < 0)) throw bad("Enter a valid amount for every member");
    const sum = parts.reduce((a, b) => a + b, 0);
    if (sum !== total) throw bad(`Shares add up to ₹${toR(sum)} but the total is ₹${toR(total)}`);
  } else if (splitType === "percentage") {
    const pcts = items.map((i) => Number(i.value));
    if (pcts.some((p) => Number.isNaN(p) || p < 0)) throw bad("Enter a valid percentage for every member");
    const sum = pcts.reduce((a, b) => a + b, 0);
    if (Math.abs(sum - 100) > 0.001) throw bad(`Percentages add up to ${Math.round(sum * 100) / 100}%, they must add up to 100%`);
    parts = pcts.map((p) => Math.floor((total * p) / 100));
    let rem = total - parts.reduce((a, b) => a + b, 0);
    for (let i = 0; rem > 0; i = (i + 1) % parts.length) {
      if (pcts[i] > 0) {
        parts[i]++;
        rem--;
      }
    }
  } else {
    throw bad("Invalid split type");
  }

  return items.map((it, i) => ({
    user: it.user,
    amount: toR(parts[i]),
    value: splitType === "equal" ? undefined : Number(it.value),
  }));
}

module.exports = { computeShares, bad };
