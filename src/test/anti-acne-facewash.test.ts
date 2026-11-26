import { describe, expect, it } from "vitest";
import { ingredients, quiz, quizResult, scripts } from "@/content/anti-acne-facewash";

describe("PKG Anti Acne Facewash training", () => {
  it("lists all 27 ingredients", () => expect(ingredients).toHaveLength(27));
  it("has an 8-question assessment", () => expect(quiz).toHaveLength(8));
  it("all correct answers pass with 8/8", () => {
    expect(quizResult(quiz.map((q) => q.answer))).toEqual({ score: 8, total: 8, passed: true });
  });
  it("5 of 8 fails", () => {
    const a = quiz.map((q, i) => (i < 5 ? q.answer : (q.answer + 1) % q.options.length));
    expect(quizResult(a)).toEqual({ score: 5, total: 8, passed: false });
  });
  it("has a script for each of the 8 conversation cards", () => expect(scripts.length).toBeGreaterThanOrEqual(8));
});
