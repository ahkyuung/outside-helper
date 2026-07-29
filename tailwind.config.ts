import type { Config } from "tailwindcss";
import {
	DISABLED_ICON_COLOR,
	MEET_COLOR,
	TIMER_COLOR,
} from "./lib/design-tokens";

export default {
	darkMode: ["class"],
	content: [
		"./pages/**/*.{js,ts,jsx,tsx,mdx}",
		"./components/**/*.{js,ts,jsx,tsx,mdx}",
		"./app/**/*.{js,ts,jsx,tsx,mdx}",
		"./src/**/*.{js,ts,jsx,tsx,mdx}",
	],
	theme: {
		extend: {
			colors: {
				background: "hsl(var(--background))",
				foreground: "hsl(var(--foreground))",
				card: {
					DEFAULT: "hsl(var(--card))",
					foreground: "hsl(var(--card-foreground))",
				},
				popover: {
					DEFAULT: "hsl(var(--popover))",
					foreground: "hsl(var(--popover-foreground))",
				},
				primary: {
					DEFAULT: "hsl(var(--primary))",
					foreground: "hsl(var(--primary-foreground))",
				},
				secondary: {
					DEFAULT: "hsl(var(--secondary))",
					foreground: "hsl(var(--secondary-foreground))",
				},
				muted: {
					DEFAULT: "hsl(var(--muted))",
					foreground: "hsl(var(--muted-foreground))",
				},
				accent: {
					DEFAULT: "hsl(var(--accent))",
					foreground: "hsl(var(--accent-foreground))",
				},
				destructive: {
					DEFAULT: "hsl(var(--destructive))",
					foreground: "hsl(var(--destructive-foreground))",
				},
				border: "hsl(var(--border))",
				input: "hsl(var(--input))",
				ring: "hsl(var(--ring))",
				chart: {
					"1": "hsl(var(--chart-1))",
					"2": "hsl(var(--chart-2))",
					"3": "hsl(var(--chart-3))",
					"4": "hsl(var(--chart-4))",
					"5": "hsl(var(--chart-5))",
				},
				// iOS HIG tokens — guides/design/design-guidelines.md §1
				"label-primary": "#000000",
				"label-secondary": "rgba(60,60,67,.60)",
				"label-tertiary": "rgba(60,60,67,.30)",
				separator: "rgba(60,60,67,.18)",
				"fill-tertiary": "rgba(118,118,128,.12)",
				"tint-blue": "#007AFF",
				"tint-blue-pressed": "#0062CC",
				"blue-wash": "rgba(0,122,255,.10)",
				green: "#34C759",
				"green-text": "#248A3D",
				"green-wash": "rgba(52,199,89,.14)",
				orange: "#FF9500",
				"orange-text": "#B25000",
				"orange-wash": "rgba(255,149,0,.16)",
				red: "#FF3B30",
				gray: DISABLED_ICON_COLOR,
				teal: "#30B0C7",
				// meet category tokens — guides/design/meet-scheduler-guidelines.md §1
				meet: MEET_COLOR,
				"meet-wash-1": "rgba(88,86,214,.14)",
				"meet-wash-2": "rgba(88,86,214,.30)",
				"meet-wash-3": "rgba(88,86,214,.52)",
				// timer category token — guides/design/timer-guidelines.md §1
				timer: TIMER_COLOR,
			},
			borderRadius: {
				lg: "var(--radius)",
				md: "calc(var(--radius) - 2px)",
				sm: "calc(var(--radius) - 4px)",
				card: "16px",
				btn: "14px",
				chip: "8px",
				pill: "100px",
			},
		},
	},
	plugins: [require("tailwindcss-animate")],
} satisfies Config;
