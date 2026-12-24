# How to edit the study content

All study topics are in `content/skills/*.txt`. Open a file, change the words, save.

```
## python | Python                      <- short name for the address | name on the site
why: One or two sentences.
project: One small project.
link: Name of the free resource | https://address
- Syntax: indentation; statements; comments     <- Topic: study points, separated by ;
```

- Topics appear in the same order as in the file.
- Renaming a topic resets the tick that students gave it.
- Which skills belong to which role, and in which order: `content/roles.ts`.
  Each skill is one 3D part, so adding a skill to a role also needs a part in `components/machine/models.ts`.
- The shape of each skill is in `components/machine/shapes.ts`. Pictures of the finished objects are in `public/objects/`;
  they do not change by themselves when a shape changes.
- The contact email is at the end of `content/roles.ts`.
- Check your edits with `npm run dev`. A line in the wrong format stops the page with a message that names the file and the skill.
- Founder details on Home and About are in `content/people.ts`. To show a photo, put it in `public/people/` and add its `photo` line.
- The words that the resume check looks for are in `content/keywords.ts`, grouped by skill.
- Pack prices and delivery days are in `content/pack.ts`. After the first 10 students, set `open` to `false` there.
