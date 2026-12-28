export const openapiSpec = `openapi: 3.1.0
info:
  title: api.ehis.gay
  version: 0.1.0
  description: API for ehis.gay with stuff!
servers:
  - url: https://api.ehis.gay
tags:
  - name: boobs
    description: per-uuid over-limit config storage
  - name: Windows Package Manager
    description: Look up a package in the Windows Package Manager manifest
  - name: meta
    description: service health
  - name: legal
    description: terms of service and privacy policy links shown by clients before opting in
  - name: YouTube
    description: keyless YouTube channel uploads via the public Atom feeds, embeddable on Google Sites
paths:
  /v1/boobs/register:
    post:
      tags: [boobs]
      summary: opt in to boob sync
      description: registers your uuid and returns a token
      operationId: registerBoobs
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [uuid]
              properties:
                uuid:
                  type: string
                  format: uuid
                is_microsoft:
                  type: boolean
                  description: whatever the client tells this is a microsoft account or not
                recover:
                  type: boolean
                  description: re-issue a token for an already registred uuid then keep the config and older tokens
      responses:
        "201":
          description: registered
          content:
            application/json:
              schema:
                type: object
                properties:
                  uuid:
                    type: string
                    format: uuid
                  token:
                    type: string
                  microsoft:
                    type: boolean
                  version:
                    type: integer
                    description: the API version, used by the mod to warn about version drift
                  legal:
                    $ref: "#/components/schemas/LegalInfo"
        "401":
          description: cracked was rejected
        "409":
          description: this UUID already exists (unless recover was set)
        "429":
          description: too many registrations from this ip
        "503":
          description: database exhausted or disk full
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/DbError"
  /v1/boobs:
    get:
      tags: [boobs]
      summary: fetch one or many player configs
      description: single lookup by uuid, or batch lookup of several uuids at once.
      operationId: getBoobs
      parameters:
        - name: uuid
          in: query
          schema:
            type: string
            format: uuid
        - name: multiple
          in: query
          description: comma-separated list of uuids (max 50). alias uuids also accepted.
          schema:
            type: string
      responses:
        "200":
          description: config(s)
          content:
            application/json:
              schema:
                type: object
                additionalProperties:
                  $ref: "#/components/schemas/BoobsConfig"
        "400":
          description: missing or invalid parameters
        "404":
          description: no config stored for that uuid
        "429":
          description: too many requests
        "503":
          description: database exhausted or disk full
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/DbError"
    put:
      tags: [boobs]
      summary: upload your own config
      description: requires bearer token, hash-mismatched fields are replaced, matching ones are left alone.
      operationId: putBoobs
      security:
        - bearerAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              allOf:
                - $ref: "#/components/schemas/BoobsConfig"
                - type: object
                  required: [uuid]
                  properties:
                    uuid:
                      type: string
                      format: uuid
      responses:
        "200":
          description: stored
        "401":
          description: missing or invalid token
        "503":
          description: database exhausted or disk full
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/DbError"
    delete:
      tags: [boobs]
      summary: opt out of boob sync
      description: |
        deletes your stored config, also available via the web page at /opt-out/boobs.
        pass the uuid as a query parameter and the token as a bearer token.
        no request body is used, some proxies drop bodies on DELETE.
      operationId: deleteBoobs
      security:
        - bearerAuth: []
      parameters:
        - name: uuid
          in: query
          required: true
          schema:
            type: string
            format: uuid
        - name: token
          in: query
          description: alternative to the bearer header, for when a url is easier
          schema:
            type: string
      responses:
        "200":
          description: deleted (or never existed)
        "400":
          description: missing or invalid uuid
        "401":
          description: missing or invalid token
        "503":
          description: database exhausted or disk full
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/DbError"
  /v1/boobs/multiple:
    get:
      tags: [boobs]
      summary: batch fetch player configs
      description: same as ?uuids= on /v1/boobs, but its own path. max 50 uuids.
      operationId: getBoobsMultiple
      parameters:
        - name: uuids
          in: query
          required: true
          description: comma-separated list of uuids. aliases multiple and uuid also accepted.
          schema:
            type: string
      responses:
        "200":
          description: configs that exist
          content:
            application/json:
              schema:
                type: object
                additionalProperties:
                  $ref: "#/components/schemas/BoobsConfig"
        "400":
          description: missing or invalid parameters
        "429":
          description: too many requests
        "503":
          description: database exhausted or disk full
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/DbError"
  /v1/legal:
    get:
      tags: [legal]
      summary: terms of service and privacy policy links
      description: |
        links a client (like the Over The Limits mod) should show before someone opts in.
        only the configured values are returned, an empty object means this instance has none.
      operationId: getLegal
      responses:
        "200":
          description: configured legal links
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/LegalInfo"
  /v1/winget:
    get:
      tags: [Windows Package Manager]
      summary: Look up a package in the Windows Package Manager manifest
      description: look up the package in the Windows Package Manager manifest, pass the package name for a package and a locale for a locale
      operationId: lookupWinget
      parameters:
        - name: package
          in: query
          required: true
          description: package identifier, or just the package name when publisher is passed separately
          schema:
            type: string
          examples:
            full:
              value: Microsoft.PowerToys
            split:
              value: PowerToys
        - name: publisher
          in: query
          description: publisher folder, skips the guessing
          schema:
            type: string
        - name: letter
          in: query
          description: manifests folder letter (0-9 or a-z). derived from the identifier when omitted.
          schema:
            type: string
        - name: version
          in: query
          description: pin a version instead of the newest one
          schema:
            type: string
        - name: locale
          in: query
          description: |
            which locale manifest to read, like en-US or fr-FR. defaults to en-US,
            and falls back to whatever locales exist. check availableLocales in the response.
          schema:
            type: string
          examples:
            english:
              value: en-US
            french:
              value: fr-FR
        - name: full
          in: query
          description: |
            give everything, including the parsed version, locale and installer manifests
            under \`full\`, and the untruncated description and release notes
          schema:
            type: boolean
      responses:
        "200":
          description: package found
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/WingetResult"
        "400":
          description: missing or invalid parameters
        "404":
          description: publisher, package or version not found
        "429":
          description: too many requests, or github rate limit hit
        "502":
          description: github did not answer properly
  /v1/youtube-channel:
    get:
      tags: [YouTube]
      summary: Fetch the upload off a YouTube channel
      description: Fetch a youtube video on a channel
      operationId: getYoutubeChannel
      parameters:
        - name: channel
          in: query
          required: true
          description: 24-char UC... channel id, or a youtube channel URL containing one
          schema:
            type: string
          examples:
            id:
              value: UCxxxxxxxxxxxxxxxxxxxxxx
        - name: filter
          in: query
          description: which feed to read (default all uploads)
          schema:
            type: string
            enum: [all, videos, livestreams, shorts]
            default: all
      responses:
        "200":
          description: latest video and feed entries
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/YoutubeChannelFeed"
        "400":
          description: missing or invalid channel id
        "404":
          description: no feed for this channel/playlist
        "429":
          description: too many requests
        "502":
          description: youtube did not answer properly
  /health:
    get:
      tags: [meta]
      summary: is it alive
      operationId: health
      responses:
        "200":
          description: alive
          content:
            application/json:
              schema:
                type: object
                properties:
                  ok:
                    type: boolean
                  version:
                    type: integer
                    description: the API version
components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
  schemas:
    YoutubeVideo:
      type: object
      properties:
        id:
          type: string
          description: YouTube video id
        title:
          type: string
        url:
          type: string
          format: uri
        thumbnail:
          type: string
          format: uri
        published:
          type: string
          nullable: true
          format: date-time
        updated:
          type: string
          nullable: true
          format: date-time
        views:
          type: integer
          nullable: true
        author:
          type: string
          nullable: true
    YoutubeChannelFeed:
      type: object
      properties:
        channel:
          type: string
        channel_title:
          type: string
          nullable: true
        channel_url:
          type: string
          format: uri
        filter:
          type: string
          enum: [all, videos, livestreams, shorts]
        feed:
          type: string
          format: uri
        cached:
          type: boolean
        count:
          type: integer
        latest:
          allOf:
            - $ref: "#/components/schemas/YoutubeVideo"
          nullable: true
        videos:
          type: array
          items:
            $ref: "#/components/schemas/YoutubeVideo"
    LegalInfo:
      type: object
      description: every field is optional, only configured values are returned
      properties:
        tos_url:
          type: string
          format: uri
          description: human-readable terms of service page
        privacy_url:
          type: string
          format: uri
          description: human-readable privacy policy page
        tos_text_url:
          type: string
          format: uri
          description: plain text (or text endpoint) version of the terms of service
        privacy_text_url:
          type: string
          format: uri
          description: plain text (or text endpoint) version of the privacy policy
    DbError:
      type: object
      description: database is unavailable, out of quota, or out of disk space
      properties:
        error:
          type: string
          enum: [DB_exhausted, DB_disk_full, DB_unavailable]
        donation_url:
          type: string
          format: uri
          description: optional one-time donation link set by the instance
    BoobsConfig:
      type: object
      properties:
        hash:
          type: string
          description: sha-256 of the value fields, used for cheap change detection
        bust_size:
          type: number
          format: float
        breasts_xOffset:
          type: number
          format: float
        breasts_yOffset:
          type: number
          format: float
        breasts_zOffset:
          type: number
          format: float
        breasts_cleavage:
          type: number
          format: float
        voice_pitch:
          type: number
          format: float
        bounce_multiplier:
          type: number
          format: float
        floppy_multiplier:
          type: number
          format: float
    WingetResult:
      type: object
      properties:
        letter:
          type: string
        publisher:
          type: string
        name:
          type: string
        identifier:
          type: string
        version:
          type: string
        latestVersion:
          type: string
        versionCount:
          type: integer
        locale:
          type: string
          nullable: true
          description: the locale manifest that was actually read
        availableLocales:
          type: array
          items:
            type: string
        manifestPath:
          type: string
        manifestUrl:
          type: string
          nullable: true
        manifestUrls:
          type: object
          properties:
            version:
              type: string
              nullable: true
            locale:
              type: string
              nullable: true
            installer:
              type: string
              nullable: true
        repoUrl:
          type: string
        details:
          $ref: "#/components/schemas/WingetDetails"
        full:
          type: object
          description: the parsed version, locale and installer manifests. only when full=1.
          additionalProperties: true
          properties:
            version:
              type: object
              additionalProperties: true
            locale:
              type: object
              additionalProperties: true
            installer:
              type: object
              additionalProperties: true
    WingetDetails:
      type: object
      additionalProperties: true
      properties:
        PackageIdentifier:
          type: string
        PackageVersion:
          type: string
        PackageLocale:
          type: string
        ManifestVersion:
          type: string
        PackageName:
          type: string
        Publisher:
          type: string
        PublisherUrl:
          type: string
        PublisherSupportUrl:
          type: string
        PrivacyUrl:
          type: string
        Author:
          type: string
        PackageUrl:
          type: string
        License:
          type: string
        LicenseUrl:
          type: string
        Copyright:
          type: string
        CopyrightUrl:
          type: string
        ShortDescription:
          type: string
        Description:
          type: string
        Moniker:
          type: string
        Tags:
          type: array
          items:
            type: string
        ReleaseNotes:
          type: string
        ReleaseNotesUrl:
          type: string
        InstallerType:
          type: string
        NestedInstallerType:
          type: string
        InstallerUrl:
          type: string
        InstallerSha256:
          type: string
        InstallerLocale:
          type: string
        Scope:
          type: string
        MinimumOSVersion:
          type: string
        UpgradeBehavior:
          type: string
        Commands:
          type: array
          items:
            type: string
        Protocols:
          type: array
          items:
            type: string
        FileExtensions:
          type: array
          items:
            type: string
        Installers:
          type: array
          items:
            type: object
            additionalProperties: true
            properties:
              Architecture:
                type: string
              InstallerType:
                type: string
              InstallerUrl:
                type: string
              Scope:
                type: string
              InstallerLocale:
                type: string
              MinimumOSVersion:
                type: string`;
