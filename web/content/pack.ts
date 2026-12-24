/** Prices of the Job-Ready Pack, in rupees. Home and the pack page both read them from here. */
export const pack = {
  full: 1999, fullDays: 7,
  /** Set `open` to false after the first 10 students. The offer then disappears everywhere. */
  launch: { open: true, price: 1499, students: 10 },
  small: 799, smallDays: 3,
  changes: 2, extraChange: 199,
};
export const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;
