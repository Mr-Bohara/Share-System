import { motion } from "motion/react";
import { Player } from "../room/Player";
import { GlobalVolumeControl } from "./GlobalVolumeControl";
import { NudgeControl } from "./NudgeControl";

export const Bottom = () => {
  return (
    <motion.div className="relative z-10 flex-shrink-0 border-t border-white/[0.07] bg-[#0a0a13]/90 p-3 pb-safe-plus-4 backdrop-blur-xl sm:p-4">
      <div className="flex items-center justify-between max-w-7xl mx-auto">
        <div className="hidden lg:block absolute left-6">
          <NudgeControl />
        </div>
        <div className="flex-1 max-w-3xl mx-auto">
          <Player />
        </div>
        <div className="hidden lg:block absolute right-6">
          <GlobalVolumeControl />
        </div>
      </div>
    </motion.div>
  );
};
