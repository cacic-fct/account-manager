# Account merge integration

Use the [Keycloak M2M setup](../jwt/M2M_KEYCLOAK_SETUP.md) to configure scoring and merge backends. Use the [published protobuf contract](../../../../../libs/m2m-contracts/README.md) for requests and acknowledgements.

Scorers are required by default. Set `required: false` only when the external score is dispensable. A required scoring failure stops the merge before identity or local-data changes.

After local completion, users sign in again with the primary account. If delivery to an external backend exhausts retries, an administrator can retry the failed notification in the account merge workspace. Keycloak and the database have separate recovery paths.
