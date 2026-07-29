// Kakao Maps JavaScript SDK loader (client-only). Injects the SDK script once
// and resolves with the `kakao.maps` namespace after `kakao.maps.load()` runs.
// Requires NEXT_PUBLIC_KAKAO_JS_KEY and the current host registered under the
// app's Web platform in Kakao Developers (else the SDK refuses to load).
//
// The SDK ships no TypeScript types, so the namespace is typed `any` — this is
// the one boundary where that's unavoidable; callers stay in their own typed code.

// biome-ignore lint/suspicious/noExplicitAny: Kakao Maps SDK ships no type defs.
export type KakaoMaps = any;

let loader: Promise<KakaoMaps> | null = null;

export const loadKakaoMaps = (): Promise<KakaoMaps> => {
	if (loader) {
		return loader;
	}
	loader = new Promise<KakaoMaps>((resolve, reject) => {
		if (typeof window === "undefined") {
			reject(new Error("loadKakaoMaps must run in the browser"));
			return;
		}
		const key = process.env.NEXT_PUBLIC_KAKAO_JS_KEY;
		if (!key) {
			reject(new Error("NEXT_PUBLIC_KAKAO_JS_KEY is not set"));
			return;
		}
		const w = window as unknown as { kakao?: KakaoMaps };
		if (w.kakao?.maps) {
			w.kakao.maps.load(() => resolve(w.kakao.maps));
			return;
		}
		const script = document.createElement("script");
		// autoload=false → we call kakao.maps.load() ourselves once the script runs.
		script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${key}&autoload=false`;
		script.async = true;
		script.onload = () => w.kakao.maps.load(() => resolve(w.kakao.maps));
		script.onerror = () => reject(new Error("Kakao Maps SDK failed to load"));
		document.head.appendChild(script);
	});
	return loader;
};
