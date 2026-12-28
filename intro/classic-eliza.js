// ELIZA/DOCTOR, Jeff Shrager's BASIC version, adapted by Steve North.
// Creative Computing, July/August 1977, pp. 100-103 (public domain).
// https://vintagecomputer.net/cisc367/Creative%20Computing%20Jul-Aug%201977%20Eliza%20BASIC%20listing.pdf
// Publisher David Ahl's release: https://elizagen.org/eliza-clones.html
// Preserve the DATA order and spacing. Matches are substrings, not tokens.
export const greeting="HI!  I'M ELIZA.  WHAT'S YOUR PROBLEM?"
const keywords=[
  "CAN YOU","CAN I","YOU ARE","YOURE","I DONT","I FEEL",
  "WHY DONT YOU","WHY CANT I","ARE YOU","I CANT","I AM","IM ",
  "YOU ","I WANT","WHAT","HOW","WHO","WHERE",
  "WHEN","WHY","NAME","CAUSE","SORRY","DREAM",
  "HELLO","HI ","MAYBE"," NO","YOUR","ALWAYS",
  "THINK","ALIKE","YES","FRIEND","COMPUTER","NOKEYFOUND"
]
const swaps=[
  [" ARE "," AM "],["WERE ","WAS "],[" YOU "," I "],
  ["YOUR ","MY "],[" IVE "," YOUVE "],[" IM "," YOURE "]
]
const replies=[
  "DON'T YOU BELIEVE THAT I CAN*",
  "PERHAPS YOU WOULD LIKE TO BE ABLE TO*",
  "YOU WANT ME TO BE ABLE TO*",
  "PERHAPS YOU DON'T WANT TO*",
  "DO YOU WANT TO BE ABLE TO*",
  "WHAT MAKES YOU THINK I AM*",
  "DOES IT PLEASE YOU TO BELIEVE I AM*",
  "PERHAPS YOU WOULD LIKE TO BE*",
  "DO YOU SOMETIMES WISH YOU WERE*",
  "DON'T YOU REALLY*",
  "WHY DON'T YOU*",
  "DO YOU WISH TO BE ABLE TO*",
  "DOES THAT TROUBLE YOU?",
  "TELL ME MORE ABOUT SUCH FEELINGS.",
  "DO YOU OFTEN FEEL*",
  "DO YOU ENJOY FEELING*",
  "DO YOU REALLY BELIEVE I DON'T*",
  "PERHAPS IN GOOD TIME I WILL*",
  "DO YOU WANT ME TO*",
  "DO YOU THINK YOU SHOULD BE ABLE TO*",
  "WHY CAN'T YOU*",
  "WHY ARE YOU INTERESTED IN WHETHER OR NOT I AM*",
  "WOULD YOU PREFER IF I WERE NOT*",
  "PERHAPS IN YOUR FANTASIES I AM*",
  "HOW DO YOU KNOW YOU CAN'T*",
  "HAVE YOU TRIED?",
  "PERHAPS YOU CAN NOW*",
  "DID YOU COME TO ME BECAUSE YOU ARE*",
  "HOW LONG HAVE YOU BEEN*",
  "DO YOU BELIEVE IT IS NORMAL TO BE*",
  "DO YOU ENJOY BEING*",
  "WE WERE DISCUSSING YOU-- NOT ME.",
  "OH, I*",
  "YOU'RE NOT REALLY TALKING ABOUT ME, ARE YOU?",
  "WHAT WOULD IT MEAN TO YOU IF YOU GOT*",
  "WHY DO YOU WANT*",
  "SUPPOSE YOU SOON GOT*",
  "WHAT IF YOU NEVER GOT*",
  "I SOMETIMES ALSO WANT*",
  "WHY DO YOU ASK?",
  "DOES THAT QUESTION INTEREST YOU?",
  "WHAT ANSWER WOULD PLEASE YOU THE MOST?",
  "WHAT DO YOU THINK?",
  "ARE SUCH QUESTIONS ON YOUR MIND OFTEN?",
  "WHAT IS IT THAT YOU REALLY WANT TO KNOW?",
  "HAVE YOU ASKED ANYONE ELSE?",
  "HAVE YOU ASKED SUCH QUESTIONS BEFORE?",
  "WHAT ELSE COMES TO MIND WHEN YOU ASK THAT?",
  "NAMES DON'T INTEREST ME.",
  "I DON'T CARE ABOUT NAMES-- PLEASE GO ON.",
  "IS THAT THE REAL REASON?",
  "DON'T ANY OTHER REASONS COME TO MIND?",
  "DOES THAT REASON EXPLAIN ANYTHING ELSE?",
  "WHAT OTHER REASONS MIGHT THERE BE?",
  "PLEASE DON'T APOLOGIZE!",
  "APOLOGIES ARE NOT NECESSARY.",
  "WHAT FEELINGS DO YOU HAVE WHEN YOU APOLOGIZE.",
  "DON'T BE SO DEFENSIVE!",
  "WHAT DOES THAT DREAM SUGGEST TO YOU?",
  "DO YOU DREAM OFTEN?",
  "WHAT PERSONS APPEAR IN YOUR DREAMS?",
  "ARE YOU DISTURBED BY YOUR DREAMS?",
  "HOW DO YOU DO ... PLEASE STATE YOUR PROBLEM.",
  "YOU DON'T SEEM QUITE CERTAIN.",
  "WHY THE UNCERTAIN TONE?",
  "CAN'T YOU BE MORE POSITIVE?",
  "YOU AREN'T SURE?",
  "DON'T YOU KNOW?",
  "ARE YOU SAYING NO JUST TO BE NEGATIVE?",
  "YOU ARE BEING A BIT NEGATIVE.",
  "WHY NOT?",
  "ARE YOU SURE?",
  "WHY NO?",
  "WHY ARE YOU CONCERNED ABOUT MY*",
  "WHAT ABOUT YOUR OWN*",
  "CAN YOU THINK OF A SPECIFIC EXAMPLE?",
  "WHEN?",
  "WHAT ARE YOU THINKING OF?",
  "REALLY, ALWAYS?",
  "DO YOU REALLY THINK SO?",
  "BUT YOU ARE NOT SURE YOU*",
  "DO YOU DOUBT YOU*",
  "IN WHAT WAY?",
  "WHAT RESEMBLANCE DO YOU SEE?",
  "WHAT DOES THE SIMILARITY SUGGEST TO YOU?",
  "WHAT OTHER CONNECTIONS DO YOU SEE?",
  "COULD THERE REALLY BE SOME CONNECTION?",
  "HOW?",
  "YOU SEEM QUITE POSITIVE.",
  "ARE YOU SURE?",
  "I SEE.",
  "I UNDERSTAND.",
  "WHY DO YOU BRING UP THE TOPIC OF FRIENDS?",
  "DO YOUR FRIENDS WORRY YOU?",
  "DO YOUR FRIENDS PICK ON YOU?",
  "ARE YOU SURE YOU HAVE ANY FRIENDS?",
  "DO YOU IMPOSE ON YOUR FRIENDS?",
  "PERHAPS YOUR LOVE FOR FRIENDS WORRIES YOU.",
  "DO COMPUTERS WORRY YOU?",
  "ARE YOU TALKING ABOUT ME IN PARTICULAR?",
  "ARE YOU FRIGHTENED BY MACHINES?",
  "WHY DO YOU MENTION COMPUTERS?",
  "WHAT DO YOU THINK MACHINES HAVE TO DO WITH YOUR PROBLEM?",
  "DON'T YOU THINK COMPUTERS CAN HELP PEOPLE?",
  "WHAT IS IT ABOUT MACHINES THAT WORRIES YOU?",
  "SAY, DO YOU HAVE ANY PSYCHOLOGICAL PROBLEMS?",
  "WHAT DOES THAT SUGGEST TO YOU?",
  "I SEE.",
  "I'M NOT SURE I UNDERSTAND YOU FULLY.",
  "COME COME ELUCIDATE YOUR THOUGHTS.",
  "CAN YOU ELABORATE ON THAT?",
  "THAT IS QUITE INTERESTING."
]

// Lines 2530-2560. One-based first reply and count for each keyword.
// The printed index ends at reply 111, leaving 112 unused.
const ranges=[
  [1,3],[4,2],[6,4],[6,4],[10,4],[14,3],
  [17,3],[20,2],[22,3],[25,3],[28,4],[28,4],
  [32,3],[35,5],[40,9],[40,9],[40,9],[40,9],
  [40,9],[40,9],[49,2],[51,4],[55,4],[59,4],
  [63,1],[63,1],[64,5],[69,5],[74,2],[76,4],
  [80,3],[83,7],[90,3],[93,6],[99,7],[106,6]
]

// Lines 430-555. Each pair gets its own pass, exchanging in both
// directions. The extra trailing space is part of the BASIC lookahead.
function reflect(tail){
  let phrase=' '+tail
  for(const [a,b] of swaps){
    for(let i=0;i<phrase.length;i++){
      let from
      if(i+a.length<phrase.length&&phrase.startsWith(a,i))from=a
      else if(i+b.length<phrase.length&&phrase.startsWith(b,i))from=b
      if(!from)continue
      const to=from===a?b:a
      phrase=phrase.slice(0,i)+to+phrase.slice(i+from.length)
      i+=to.length
    }
  }
  if(phrase[1]===' ')phrase=phrase.slice(1)
  return phrase
}

export function classicEliza(){
  // The program remembers one previous line and a separate reply
  // cursor for each keyword, even those that share the same replies.
  const cursor=new Uint8Array(keywords.length)
  let previous
  return text=>{
    const input=' '+text.trim().toUpperCase().replace(/['’]/g,'')+'  '
    if(input.includes('SHUT'))return 'SHUT UP...'
    if(input===previous)return "PLEASE DON'T REPEAT YOURSELF!"
    previous=input
    // Lines 290-370 keep the last occurrence of the highest-priority
    // match. The final entry is also the no-match response group.
    const found=keywords.findIndex(key=>input.includes(key))
    const index=found<0?keywords.length-1:found
    const [start,count]=ranges[index]
    const response=replies[start-1+cursor[index]]
    cursor[index]=(cursor[index]+1)%count
    if(!response.endsWith('*'))return response
    const key=keywords[index]
    const tail=input.slice(input.lastIndexOf(key)+key.length)
    return (response.slice(0,-1)+reflect(tail)).trimEnd()
  }
}
