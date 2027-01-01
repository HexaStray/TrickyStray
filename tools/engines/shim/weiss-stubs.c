/* Weiss can ask two websites for help. This build plays on its own. */
#include "onlinesyzygy/onlinesyzygy.h"
#include "noobprobe/noobprobe.h"
bool OnlineSyzygy = false, NoobBook = false;
int NoobLimit = 0, failedQueries = 0;
bool QueryRoot(const Position *pos, unsigned *wdl, unsigned *dtz, Move *move) { (void)pos; (void)wdl; (void)dtz; (void)move; return false; }
bool ProbeNoob(const Position *pos) { (void)pos; return false; }
void NoobBookSetMode(const char *str) { (void)str; }
