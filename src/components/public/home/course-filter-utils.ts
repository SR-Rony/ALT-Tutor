export function classesOf(syllabus: string): string[] {
  const lv = syllabus.trim();
  let nums: number[];
  if (/^(International )?AS Level$/i.test(lv)) {
    nums = [11];
  } else if (/^(International )?A Level$/i.test(lv)) {
    nums = [12];
  } else if (/^(HSC|DP)/i.test(lv)) {
    nums = [11, 12];
  } else if (/^Pre O Level$/i.test(lv)) {
    nums = [7, 8];
  } else {
    nums = [9, 10];
  }
  return nums.map((n) => `Class ${n}`);
}

export function baseOf(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*$/, "").trim() || name;
}
