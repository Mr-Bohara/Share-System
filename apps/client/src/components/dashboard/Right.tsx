import { SettingsPanel } from "@/components/room/SettingsPanel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MessageCircle, Rotate3D, Settings2 } from "lucide-react";
import { Chat } from "./right/Chat";
import { SpatialAudio } from "./right/SpatialAudio";

/** Right-side workspace tabs: Chat, Studio (spatial audio), Settings. */
export const Right = ({ showSettings = true }: { showSettings?: boolean }) => {
  return (
    <Tabs defaultValue="chat" className="brand-card flex min-h-[420px] flex-col overflow-hidden">
      <div className="p-2">
        <TabsList className="grid w-full grid-cols-3 rounded-xl border border-white/[0.06] bg-white/[0.03] p-1">
          <TabsTrigger value="chat" className="gap-1.5 rounded-lg text-xs data-[state=active]:bg-white/10">
            <MessageCircle className="size-3.5" />
            Chat
          </TabsTrigger>
          <TabsTrigger value="studio" className="gap-1.5 rounded-lg text-xs data-[state=active]:bg-white/10">
            <Rotate3D className="size-3.5" />
            Studio
          </TabsTrigger>
          {showSettings ? (
            <TabsTrigger value="settings" className="gap-1.5 rounded-lg text-xs data-[state=active]:bg-white/10">
              <Settings2 className="size-3.5" />
              Settings
            </TabsTrigger>
          ) : null}
        </TabsList>
      </div>

      <TabsContent value="chat" className="relative min-h-[360px] flex-1 overflow-hidden">
        <Chat />
      </TabsContent>
      <TabsContent value="studio" className="min-h-[360px] flex-1 overflow-auto p-3">
        <SpatialAudio />
      </TabsContent>
      {showSettings ? (
        <TabsContent value="settings" className="min-h-[360px] flex-1 overflow-auto p-3">
          <SettingsPanel />
        </TabsContent>
      ) : null}
    </Tabs>
  );
};
