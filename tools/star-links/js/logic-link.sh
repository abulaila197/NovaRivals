#!/bin/sh
# copies the app's rule solver next to the maker (node runs .ts files directly, but needs './nb.ts' imports)
sed "1s#.*#import { nbrs } from './nb.ts';#" "$(dirname "$0")/../../../src/features/star/logic.ts" > "$(dirname "$0")/logic.ts"
