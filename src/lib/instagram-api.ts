const apiVersion = process.env.INSTAGRAM_GRAPH_API_VERSION || "v22.0";

type InstagramErrorPayload = {
  error?: {
    message?: string;
    code?: number;
  };
};

export class InstagramApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: number,
  ) {
    super(message);
    this.name = "InstagramApiError";
  }
}

export async function instagramRequest<T>(
  path: string,
  params: Record<string, string>,
  accessToken: string,
): Promise<T> {
  const url = new URL(
    `https://graph.instagram.com/${apiVersion}/${path}`,
  );
  url.search = new URLSearchParams({
    ...params,
    access_token: accessToken,
  }).toString();

  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const payload = (await response.json()) as T & InstagramErrorPayload;
  if (!response.ok) {
    throw new InstagramApiError(
      payload.error?.message || "Instagram could not complete this request.",
      response.status,
      payload.error?.code,
    );
  }
  return payload;
}

export function isInstagramTokenError(error: unknown) {
  return (
    error instanceof InstagramApiError &&
    (error.status === 401 || error.code === 190)
  );
}
