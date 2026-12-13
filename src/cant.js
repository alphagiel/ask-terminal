// Things ask does not do. We say so plainly and show what the user can do instead.
export const CANT = {
  cant_chat: `I'm not much for small talk, but I can help with your terminal. Try:
  ask find invoice pdf from last week
  ask move it to Projects/Apps/
  ask what changed
  ask where am I`,
  cant_delete_branches: `Deleting branches isn't something I do yet. Here's how, from inside the repo:
  1. See what you have:      git branch
  2. Delete all but main:    git branch | grep -v main | xargs git branch -d
     (-d keeps unmerged work safe. Use -D only if you're sure.)
  3. Remote branches:        git push origin --delete <branch>   (one at a time, it affects your team)`,
  cant_delete_files: `Deleting files isn't something I do yet. Here's how:
  1. Find it:    ask find <name>   (pick "Show in Finder")
  2. Delete it:  drag it to the Trash, or in Terminal: rm <path>
     (rm is permanent. For a folder: rm -r <path>)`,
  cant_git_change: `Changing git (commit, push, pull, switch, merge) isn't something I do yet. Here's how, from inside the repo:
  1. See where you are:  ask what changed
  2. Then run the git command directly, e.g. git commit -am "message" or git push`,
};
export const CANT_LABEL = {
  cant_chat: "That's not a terminal question (show what I can do)",
  cant_delete_branches: "Delete branches (not yet, show me how)",
  cant_delete_files: "Delete files (not yet, show me how)",
  cant_git_change: "Change git (not yet, show me how)",
};
