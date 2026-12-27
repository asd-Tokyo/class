# VocabCraft Arena 2.0
Existing VocabCraft / 3D classroom remain unchanged. Teacher: arena-host.html; student: arena.html.
- 1 room up to 40 students; teacher keeps tab open. Login is anonymous and nickname only. 1/2/3/5/7 minutes.
- 100 shared coins: 20 gold (3), 30 silver (2), 50 copper (1). Exactly one student may claim a coin. Twenty start on jump platforms. After the last claim, respawn exactly 100 coins, with a new generation of IDs. 
- 15 seconds of exploration per student, followed by 3/4/5 consecutive questions; after each answer, 1.25 seconds of feedback or press Next. Incorrect answer reveals the correct choice or accepted text. Timeout also reveals the answer. Each question independently uses CSV time_seconds=10,20,30. 
- Correct answer: 10 + floor(15 * (remaining time / allotted time)); max 25; captured server timestamp. Wrong or timed out: zero. Scores rank by cumulative earnings, then correct count.
- Wood 1, stone 2, gem 3. Build only within assigned 4×4 plot, height 8 blocks. Remove your own block free, other player's block costs exactly 20. Fixed platforms cannot be removed. 
- Room under arenaRooms, own position/request only; teacher writes game, private deck, individual question/session, graded results. Requests processed serially by teacher; simultaneous claims cannot duplicate the same coin, or charge twice for the same deleted block. Students cannot write scores. Position updates every 400ms when moving.
- The teacher must keep the browser tab available; this is a classroom game with client-reported movement, not a cheat-proof competitive server. Separate question deadlines and private per-student answer feedback. No personal information in CSV.
- Firebase setup: merge arena-rules.json as rules.arenaRooms, preserving existing rooms/blockRooms. Dependency engine.mjs is the existing VocabCraft engine. Firebase SDK files are in ../typing-arena/.
- Tests: node arena-test.mjs (44 assertions).
