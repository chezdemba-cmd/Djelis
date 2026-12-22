import { pagination } from "./pagination";

describe("pagination du catalogue", () => {
  it("borne la pagination", () => {
    expect(pagination("abc", "-5", 20)).toEqual({ page: 1, limit: 20 });
    expect(pagination("0", "1000000", 20)).toEqual({ page: 1, limit: 50 });
    expect(pagination("3", "10", 20)).toEqual({ page: 3, limit: 10 });
    expect(pagination(["1"], undefined, 10)).toEqual({ page: 1, limit: 10 });
  });
});
