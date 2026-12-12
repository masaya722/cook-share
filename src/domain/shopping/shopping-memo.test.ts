import { describe, expect, it } from "vitest";
import { Ingredient } from "../recipe/ingredient";
import { Recipe } from "../recipe/recipe";
import { Servings } from "../recipe/servings";
import { mergeMemoText, parseMemoLine, removeDoneLines, ShoppingMemo, toggleLine } from "./shopping-memo";

const curry = Recipe.create({
  id: "curry",
  title: "カレー",
  servings: Servings.of(2),
  ingredients: [Ingredient.of("豚ばら肉", "200g"), Ingredient.of("玉ねぎ", "1個"), Ingredient.of("塩", "少々")],
});
const memo = (text = "") => ShoppingMemo.reconstitute({ text, version: 1 });

describe("メモの行", () => {
  it("☐・☑ で始まる行はチェックできる行、それ以外は見出しや一言メモ", () => {
    expect(parseMemoLine("☐ 牛乳 2本")).toEqual({ kind: "check", done: false, text: "牛乳 2本" });
    expect(parseMemoLine("☑ 卵")).toEqual({ kind: "check", done: true, text: "卵" });
    expect(parseMemoLine("🛒 スーパー")).toEqual({ kind: "text", text: "🛒 スーパー" });
  });

  it("チェックできる行だけ ☐ ↔ ☑ を切り替えられる", () => {
    const text = "🛒\n☐ 牛乳\n☑ 卵";
    expect(toggleLine(text, 1)).toBe("🛒\n☑ 牛乳\n☑ 卵");
    expect(toggleLine(text, 2)).toBe("🛒\n☐ 牛乳\n☐ 卵");
    expect(toggleLine(text, 0)).toBe(text);
  });

  it("買った行（☑）をまとめて消せる。見出しや一言メモは残る", () => {
    expect(removeDoneLines("🛒\n☑ 牛乳\n☐ 卵\n\n\n☑ 靴洗剤\n安ければ2個")).toBe("🛒\n☐ 卵\n\n安ければ2個");
  });
});

describe("レシピの材料を入れる", () => {
  it("作る人数に合わせて増減し、料理名の見出しを付けて末尾に足す", () => {
    expect(memo("☐ 牛乳\n").addIngredientsOf(curry, 4).text).toBe(
      ["☐ 牛乳", "", "【カレー（4人分）】", "☐ 豚ばら肉 400g", "☐ 玉ねぎ 2個", "☐ 塩 少々"].join("\n"),
    );
  });

  it("メモが空なら見出しから始まる", () => {
    expect(memo().addIngredientsOf(curry, 2).text.split("\n")[0]).toBe("【カレー（2人分）】");
  });

  it("同じ食材が何度か出てくるレシピでは、1 行にまとめて合算する", () => {
    const recipe = Recipe.create({
      id: "nikujaga",
      title: "肉じゃが",
      servings: Servings.of(2),
      ingredients: [
        Ingredient.of("しょうゆ", "大さじ1"),
        Ingredient.of("牛肉", "200g"),
        Ingredient.of("しょうゆ", "大さじ1/2"),
      ],
    });
    expect(memo().addIngredientsOf(recipe, 2).text).toBe("【肉じゃが（2人分）】\n☐ しょうゆ 大さじ1と1/2\n☐ 牛肉 200g");
  });

  it("作る人数は 1 人以上の整数", () => {
    expect(() => memo().addIngredientsOf(curry, 0)).toThrow("作る人数は 1 人以上にしてください");
    expect(() => memo().addIngredientsOf(curry, 1.5)).toThrow("作る人数は 1 人以上にしてください");
  });

  it("材料のないレシピは入れられない", () => {
    const empty = Recipe.create({ id: "x", title: "x", servings: Servings.assumed(), ingredients: [] });
    expect(() => memo().addIngredientsOf(empty, 2)).toThrow("材料が登録されていません");
  });
});

describe("2 人の書き換えをまとめる", () => {
  const base = "☐ 牛肉\n☐ 卵";

  it("妻が牛乳を足している間に、夫がレシピの材料を入れた → どちらも残る", () => {
    const server = `${base}\n\n【カレー（2人分）】\n☐ 玉ねぎ 1個`;
    const local = "☐ 牛肉\n☐ 卵\n☐ 牛乳";
    expect(mergeMemoText(base, server, local)).toBe("☐ 牛肉\n☐ 卵\n☐ 牛乳\n\n【カレー（2人分）】\n☐ 玉ねぎ 1個");
  });

  it("相手がチェックした行も、手元で足した行も残る", () => {
    const server = "☑ 牛肉\n☐ 卵";
    const local = "☐ 牛肉\n☐ 卵\n☐ 靴洗剤";
    expect(mergeMemoText(base, server, local)).toBe("☑ 牛肉\n☐ 卵\n☐ 靴洗剤");
  });

  it("手元でチェックした行は、相手の文章にも当てはめる", () => {
    const server = "☐ 牛肉\n☐ 卵\n☐ 筆箱";
    const local = "☐ 牛肉\n☑ 卵";
    expect(mergeMemoText(base, server, local)).toBe("☐ 牛肉\n☑ 卵\n☐ 筆箱");
  });

  it("手元で消した行は、相手の文章からも消える", () => {
    const server = "☐ 牛肉\n☐ 卵\n☐ 筆箱";
    const local = "☐ 卵";
    expect(mergeMemoText(base, server, local)).toBe("☐ 卵\n☐ 筆箱");
  });

  it("相手が何も変えていなければ、手元の文章そのまま", () => {
    const local = "🛒\n☐ 牛肉\n安いほう\n☐ 卵";
    expect(mergeMemoText(base, base, local)).toBe(local);
  });
});
