import { Injectable } from "@nestjs/common";

export interface BufferChannel {
  id: string;
  organizationId: string;
  service: string;
  type: string;
  isDisconnected: boolean;
  isLocked: boolean;
}

export interface BufferPost {
  text: string;
  metadata: Record<string, unknown>;
  assets?: { image: { id: string } }[];
}

/** Refus explicite de Buffer : rien n'a été publié et un nouvel essai échouerait. */
export class BufferRefusal extends Error {}
/** Requête écartée avant traitement (clé, quota) : rien n'a été publié. */
export class BufferRejected extends Error {}
/** Réponse perdue pendant la publication : le résultat est inconnu. */
export class BufferUncertain extends Error {}

const API = "https://api.buffer.com";
const UPLOADS = "https://uploads.buffer.com/uploads";
const TIMEOUT_MS = 30_000;

/** Accès à Buffer (https://developers.buffer.com). La clé n'est jamais journalisée. */
@Injectable()
export class BufferClient {
  private get key(): string {
    return process.env.BUFFER_API_KEY?.trim() || "";
  }

  isConfigured(): boolean {
    return Boolean(this.key);
  }

  private async query(query: string, variables: Record<string, unknown> = {}) {
    const res = await fetch(API, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        Authorization: `Bearer ${this.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query, variables }),
    });
    if ([401, 403, 429].includes(res.status)) {
      throw new BufferRejected(`Buffer a répondu HTTP ${res.status}`);
    }
    if (!res.ok) throw new Error(`Buffer a répondu HTTP ${res.status}`);
    const { data, errors } = await res.json();
    if (errors?.length || !data) {
      throw new BufferRefusal(errors?.[0]?.message || "Réponse Buffer vide");
    }
    return data;
  }

  /** Comptes utilisables, toutes organisations confondues. */
  async channels(): Promise<BufferChannel[]> {
    const { account } = await this.query(
      `query { account { organizations { id } } }`
    );
    const lists = await Promise.all(
      account.organizations.map(({ id }) =>
        this.query(
          `query ($id: OrganizationId!) {
            channels(input: { organizationId: $id }) {
              id organizationId service type isDisconnected isLocked
            }
          }`,
          { id }
        )
      )
    );
    return lists
      .flatMap(({ channels }) => channels)
      .filter((channel) => !channel.isDisconnected && !channel.isLocked);
  }

  /** Dépose une image et renvoie son identifiant. Ne publie rien. */
  async uploadImage(
    organizationId: string,
    filename: string,
    image: Buffer
  ): Promise<string> {
    const encode = (value: string) => Buffer.from(value).toString("base64");
    const res = await fetch(UPLOADS, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        Authorization: `Bearer ${this.key}`,
        "Tus-Resumable": "1.0.0",
        "Content-Type": "application/offset+octet-stream",
        "Upload-Metadata": `filename ${encode(
          filename
        )},organizationId ${encode(organizationId)}`,
        "Upload-Length": String(image.length),
      },
      body: new Uint8Array(image),
    });
    if (!res.ok) throw new Error(`Envoi d'image refusé (HTTP ${res.status})`);
    const { id, status } = await res.json();
    if (!id || status !== "ready") throw new Error("Image non reçue");
    return id;
  }

  /** Publie immédiatement. Une réponse perdue lève `BufferUncertain`. */
  async publish(channelId: string, post: BufferPost): Promise<string> {
    let data;
    try {
      data = await this.query(
        `mutation ($input: CreatePostInput!) {
          createPost(input: $input) {
            ... on PostActionSuccess { post { id } }
            ... on MutationError { message }
          }
        }`,
        {
          input: {
            ...post,
            channelId,
            schedulingType: "automatic",
            mode: "shareNow",
          },
        }
      );
    } catch (error) {
      if (error instanceof BufferRefusal || error instanceof BufferRejected)
        throw error;
      throw new BufferUncertain(error.message);
    }
    const result = data.createPost;
    if (!result?.post?.id) {
      throw new BufferRefusal(result?.message || "Publication refusée");
    }
    return result.post.id;
  }
}
