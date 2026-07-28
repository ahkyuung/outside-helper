import { PresetForm } from "@/components/timer/PresetForm";

/**
 * 새 프리셋 (`/timer/new`) — timer-guidelines.md §4.2. Plain Server Component
 * shell: all the interactive state lives in `PresetForm` (Client Component),
 * rendered here with no `preset` prop, i.e. create mode.
 */
const NewPresetPage = () => <PresetForm />;

export default NewPresetPage;
