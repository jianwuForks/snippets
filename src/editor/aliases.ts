/**
 * Redux actions that are usually thunks must be implemented with aliases
 * https://github.com/tshaddix/webext-redux/wiki/Advanced-Usage
 */

import { Octokit } from "@octokit/rest";
import { Dispatch } from "redux";

import {
  LOAD_SNIPPETS,
  LOADING_SNIPPETS,
  LOAD_LEGACY_SNIPPETS,
  LOADED_LEGACY_SNIPPETS,
  SAVE_SNIPPETS,
  SAVING_SNIPPETS,
  loadedSnippets,
  savedSnippets,
} from "./actions/snippets";
import { RootState } from "./reducers";

type Snippet = {
  name: string;
  body: string;
};

let latestLoadRequestId = 0;

const makeSerializableError = (error: any, context: string): Error => {
  if (error && typeof error === "object") {
    error.context = context;
    if (typeof error.message === "string") {
      Object.defineProperty(error, "message", {
        value: error.message,
        enumerable: true,
        configurable: true,
        writable: true,
      });
    }
    return error;
  }

  const wrapped: any = new Error(String(error));
  wrapped.context = context;
  Object.defineProperty(wrapped, "message", {
    value: wrapped.message,
    enumerable: true,
    configurable: true,
    writable: true,
  });
  return wrapped;
};

const loadSnippets = (octokit: Octokit) => () => (
  dispatch: Dispatch,
  getState: () => RootState
) => {
  const { gistId, accessToken } = getState().settings;
  if (!accessToken) {
    return;
  }

  if (!gistId) {
    dispatch(
      loadedSnippets(
        makeSerializableError(new Error("Missing Gist ID"), "load snippets")
      )
    );
    return;
  }

  const loading = getState().snippets.loading;
  if (loading) {
    return;
  }

  const requestId = ++latestLoadRequestId;
  dispatch({ type: LOADING_SNIPPETS });

  octokit.gists
    .get({ gist_id: gistId })
    .then(({ data: gist }) => {
      const currentSettings = getState().settings;
      if (
        requestId !== latestLoadRequestId ||
        currentSettings.accessToken !== accessToken ||
        currentSettings.gistId !== gistId
      ) {
        return;
      }

      dispatch(
        loadedSnippets(
          null,
          Object.entries(gist.files || {}).reduce(
            (snippets, [fileName, gistFile]) => {
              if (!gistFile) {
                return snippets;
              }

              const { truncated, content } = gistFile;

              snippets[fileName] = {
                name: fileName,
                // TODO handle truncated files
                body: truncated ? "(Truncated)" : content || "",
              };
              return snippets;
            },
            {} as { [name: string]: Snippet }
          )
        )
      );
    })
    .catch((error) => {
      const currentSettings = getState().settings;
      if (
        requestId !== latestLoadRequestId ||
        currentSettings.accessToken !== accessToken ||
        currentSettings.gistId !== gistId
      ) {
        return;
      }

      dispatch(loadedSnippets(makeSerializableError(error, "load snippets")));
    });
};

type GistFile = {
  content?: string;
  filename?: string;
};

const saveSnippets = (octokit: Octokit) => () => (
  dispatch: Dispatch,
  getState: () => RootState
) => {
  const {
    snippets: { data },
    settings: { gistId },
  } = getState();

  if (!data) return;

  dispatch({ type: SAVING_SNIPPETS });

  const files = Object.entries(data).reduce((files, [name, snippet]) => {
    if (snippet.deleted) {
      files[name] = null;
    } else if (snippet.content.local !== snippet.content.remote) {
      const content = snippet.content.local.trim()
        ? snippet.content.local
        : "(Github Gists can't be empty so Snippets saved this content)";

      files[name] = { content };
    }

    if (snippet.renamed) {
      files[name] = files[name] || {};
      (files[name] as GistFile).filename = snippet.renamed;
    }

    return files;
  }, {} as { [name: string]: GistFile | null });

  octokit.gists
    .update({ gist_id: gistId, files })
    .then(() => dispatch(savedSnippets(null)))
    .catch((error) => {
      dispatch(savedSnippets(makeSerializableError(error, "save snippets")));
    });
};

const loadLegacySnippets = () => async (dispatch: Dispatch) => {
  const storage = await chrome.storage.sync.get();
  const snippets: Record<
    string,
    { content?: string; body?: string; name: string }
  > = storage.snippets;
  const processedSnippets = Object.entries(snippets).reduce(
    (snippets, [id, value]) => {
      const { content, body, name } = value;
      if (body || content) {
        snippets[name] = body || content || "";
      }
      return snippets;
    },
    {} as { [name: string]: string }
  );

  dispatch({
    type: LOADED_LEGACY_SNIPPETS,
    error: null,
    snippets: processedSnippets,
  });
};

export default (octokit: Octokit) => ({
  [LOAD_SNIPPETS]: loadSnippets(octokit),
  [SAVE_SNIPPETS]: saveSnippets(octokit),
  [LOAD_LEGACY_SNIPPETS]: loadLegacySnippets,
});
