import Button from "@material-ui/core/Button";
import TextField from "@material-ui/core/TextField";
import React from "react";
import { connect } from "react-redux";
import { RouteComponentProps } from "react-router-dom";

import { actions as settingsActions } from "../actions/settings";
import { loadSnippets } from "../actions/snippets";
import { pages, CREATE_ACCESS_TOKEN_URL } from "../constants";
import { RootState } from "../reducers";

type Props = {
  gistId: string | false;
  settingsAccessToken: string | false;
  loadSnippets: () => void;
  accessToken: (accessToken: string) => void;
};

type State = {
  accessTokenInput: string;
  submittedToken: string | null;
};

class Login extends React.Component<Props & RouteComponentProps, State> {
  state: State = {
    accessTokenInput: "",
    submittedToken: null,
  };

  handleAccessTokenInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    this.setState({
      accessTokenInput: event.target.value,
    });
  };

  navigateAfterLogin = () => {
    if (this.props.history.location.pathname !== pages.LOGIN) {
      return;
    }
    if (this.props.gistId) {
      this.props.loadSnippets();
      this.props.history.replace(pages.MAIN);
    } else {
      this.props.history.replace(pages.SELECT_GIST);
    }
  };

  handleSave = (event?: React.FormEvent) => {
    if (event) {
      event.preventDefault();
    }
    const token = this.state.accessTokenInput.trim();
    if (!token) {
      return;
    }

    if (token === this.props.settingsAccessToken) {
      this.navigateAfterLogin();
      return;
    }

    this.setState({ submittedToken: token });
    this.props.accessToken(token);
  };

  componentDidUpdate(prevProps: Props & RouteComponentProps) {
    const { settingsAccessToken } = this.props;
    const { submittedToken } = this.state;
    if (
      settingsAccessToken &&
      (submittedToken
        ? settingsAccessToken === submittedToken
        : settingsAccessToken !== prevProps.settingsAccessToken)
    ) {
      this.navigateAfterLogin();
    }
  }

  render() {
    return (
      <div style={{ maxWidth: 600, margin: "10vh auto", textAlign: "center" }}>
        <h1>Authenticate with Github</h1>
        <p>
          In order to store snippets in a Github Gist, you'll need to provide a
          Github access token. It must have the "gist" scope.
        </p>
        <div style={{ marginBottom: "20px" }}>
          <a
            href={CREATE_ACCESS_TOKEN_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            Click here to make an access token
          </a>
        </div>
        <form
          onSubmit={this.handleSave}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <TextField
            label="Enter access token"
            value={this.state.accessTokenInput}
            onChange={this.handleAccessTokenInput}
            style={{ marginRight: "20px" }}
          />
          <Button
            type="submit"
            variant="contained"
            color="primary"
            disabled={!this.state.accessTokenInput.trim()}
          >
            Save
          </Button>
        </form>
      </div>
    );
  }
}

const mapStateToProps = ({
  settings: { gistId, accessToken: settingsAccessToken },
}: RootState) => ({
  gistId,
  settingsAccessToken,
});

const mapDispatchToProps = {
  accessToken: settingsActions.accessToken,
  loadSnippets,
};

export default connect(mapStateToProps, mapDispatchToProps)(Login);
