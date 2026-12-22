import { BadRequestException } from "@nestjs/common";
import { classifyAudio, djelisonSections, selectedGenre } from "./djelison";

describe("Rubriques DjeliSon", () => {
  it("distingue les sons des clips et conserve les podcasts YouTube", () => {
    const genre = { slug: "musique" };
    expect(classifyAudio({ genre }).section).toBe("sons");
    expect(classifyAudio({ genre, youtubeId: "testVideo01" }).section).toBe(
      "clips"
    );
    expect(
      classifyAudio({ genre: { slug: "podcasts" }, youtubeId: "testVideo01" })
        .section
    ).toBe("podcasts");
    expect(classifyAudio({ genre: { slug: "rap" } }).subcategory).toBe("Rap");
  });

  it("conserve chaque catégorie après enregistrement, y compris les accents", () => {
    const names = new Set<string>();
    for (const { id, categories } of djelisonSections) {
      for (const subcategory of categories) {
        const genre = selectedGenre(id, subcategory, "testVideo01");
        expect(names.has(genre.name)).toBe(false);
        names.add(genre.name);
        expect(classifyAudio({ genre, youtubeId: "testVideo01" })).toEqual({
          section: id,
          subcategory,
        });
      }
    }
  });

  it("refuse les combinaisons incohérentes et un faux direct", () => {
    expect(() => selectedGenre("live", "Rap", "testVideo01")).toThrow(
      BadRequestException
    );
    expect(() => selectedGenre("live", "Concerts", null)).toThrow(
      BadRequestException
    );
    expect(() => selectedGenre("recits", "Émissions", "testVideo01")).toThrow(
      BadRequestException
    );
  });
});
