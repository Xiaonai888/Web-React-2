// Small original corpus for regression testing; not a linguistic accuracy benchmark.
// Mandatory expectations use explicit rules or a pinned, verified dictionary case.
export const KHMER_CASES=Object.freeze([
  {id:'empty',text:'',options:{},expect:{noIssues:true}},
  {id:'english-emoji',text:'English only 🙂 123',options:{},expect:{noIssues:true}},
  {id:'disabled',text:'គាត់បានទិញទូរសព្ទ័។',options:{spelling:false,grammar:false},expect:{noIssues:true}},
  {id:'explicit-phrase',text:'🙂 បានបាន។',options:{spelling:false,grammarRules:[{wrong:'បានបាន',correct:'បាន'}]},expect:{issue:{original:'បានបាន',suggestion:'បាន',kind:'grammar',confidence:'review'}}},
  {id:'literal-boundary',text:'បានបានទៅ',options:{spelling:false,grammarRules:[{wrong:'បានបាន',correct:'បាន'}]},expect:{forbiddenRule:'admin-grammar-literal'}},
  {id:'mixed-text',text:'🙂 គាត់បានទិញទូរសព្ទ័ថ្មីមួយ។ English text.',options:{},observe:true},
  {id:'clean-prose',text:'គាត់បានទៅផ្ទះវិញ។ នៅពេលព្រឹក គាត់បានអានសៀវភៅ។',options:{},observe:true},
  {id:'fiction-name',text:'លីណា បាននិយាយថា៖ «សួស្តី!»',options:{allowedWords:['លីណា']},expect:{forbiddenOriginal:'លីណា'}},
  // The pinned corpus contains the typo as a frequency-only token, not a
  // headword, spelling entry or accepted variant. The candidate index must
  // never hide the verified target behind that exact typo match.
  {id:'frequency-only-typo',text:'ពត៌មាន',options:{grammar:false},expect:{issue:{original:'ពត៌មាន',suggestion:'ព័ត៌មាន',kind:'possible',confidence:'review'}}},
  {id:'approved-correction',text:'🙂 ទូរសព្ទ័។',options:{corrections:[{wrong:'ទូរសព្ទ័',correct:'ទូរស័ព្ទ',safe:true}]},expect:{issue:{original:'ទូរសព្ទ័',suggestion:'ទូរស័ព្ទ',kind:'spelling',confidence:'safe'}}},
  {id:'zero-width-boundary',text:'គាត់\u200Bបាន\u200Bទៅផ្ទះ។',options:{},observe:true},
  {id:'variants',text:'សំដី សម្ដី',options:{},observe:true},
  // Native boundary observations: inspect actual Aksara output before promoting
  // these to mandatory linguistic assertions. No change to existing gates.
  {id:'unspaced-typo-neighbor',text:'គាត់បានទិញទូរសព្ទ័ថ្មីមួយ។',options:{},observe:true},
  {id:'unspaced-admin-neighbor',text:'ទូរសព្ទ័ថ្មី។',options:{corrections:[{wrong:'ទូរសព្ទ័',correct:'ទូរស័ព្ទ',safe:true}]},observe:true},
  {id:'unspaced-fiction-dialogue',text:'«លីណា អ្នកមកហើយឬ?» នាងញញឹម។',options:{allowedWords:['លីណា']},observe:true},
  {id:'repeat',text:'គាត់ បាន បាន ត្រឡប់ទៅផ្ទះ។',options:{},observe:true},
]);
export function makeBenchmarkText(repetitions=100){if(!Number.isInteger(repetitions)||repetitions<1||repetitions>1000)throw new RangeError('Invalid benchmark repetitions');return 'នៅពេលព្រឹក គាត់បានអានសៀវភៅ។ បន្ទាប់មកគាត់បានទៅផ្ទះវិញ។\n'.repeat(repetitions);}
